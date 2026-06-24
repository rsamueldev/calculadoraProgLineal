from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import numpy as np
import matplotlib
import matplotlib.pyplot as plt
import io
import base64
import math

# Use Agg backend for non-interactive plotting
matplotlib.use('Agg')

app = FastAPI(title="Motor Matemático - Calculadora PL")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Constraint(BaseModel):
    coefficients: List[float]
    operator: str
    rhs: float

class LPProblem(BaseModel):
    objective: str
    zCoefficients: List[float]
    constraints: List[Constraint]
    variables: int
    method: str

@app.get("/")
def health_check():
    return {"status": "ok", "message": "Motor Matemático Python operando correctamente."}

def check_feasibility(point, constraints):
    x, y = point
    if round(x, 6) < 0 or round(y, 6) < 0:
        return False
    
    for c in constraints:
        val = c.coefficients[0] * x + c.coefficients[1] * y
        if c.operator == '<=' and round(val, 6) > round(c.rhs, 6):
            return False
        elif c.operator == '>=' and round(val, 6) < round(c.rhs, 6):
            return False
        elif c.operator == '=' and round(val, 6) != round(c.rhs, 6):
            return False
    return True

def sort_vertices_ccw(vertices):
    if not vertices:
        return []
    # Calculate centroid
    cx = sum(v[0] for v in vertices) / len(vertices)
    cy = sum(v[1] for v in vertices) / len(vertices)
    
    # Sort based on angle from centroid
    def angle(v):
        return math.atan2(v[1] - cy, v[0] - cx)
    
    return sorted(vertices, key=angle)

@app.post("/graphic")
def solve_graphic(problem: LPProblem):
    if problem.variables != 2:
        raise HTTPException(status_code=400, detail="El método gráfico solo soporta 2 variables.")
    
    # 1. Define all bounding lines (A * [x,y] = B)
    lines_A = []
    lines_B = []
    
    # Original constraints
    for c in problem.constraints:
        lines_A.append(c.coefficients)
        lines_B.append(c.rhs)
        
    # Non-negativity constraints: x=0, y=0
    lines_A.append([1.0, 0.0])
    lines_B.append(0.0)
    lines_A.append([0.0, 1.0])
    lines_B.append(0.0)
    
    # 2. Find all intersections
    intersections = []
    n_lines = len(lines_A)
    for i in range(n_lines):
        for j in range(i + 1, n_lines):
            A = np.array([lines_A[i], lines_A[j]])
            B = np.array([lines_B[i], lines_B[j]])
            try:
                pt = np.linalg.solve(A, B)
                intersections.append((pt[0], pt[1]))
            except np.linalg.LinAlgError:
                pass # Parallel lines

    # 3. Filter feasible vertices
    feasible_vertices = []
    for pt in intersections:
        # Check if we already have this point (avoid duplicates)
        is_dup = any(np.allclose(pt, fv, atol=1e-5) for fv in feasible_vertices)
        if not is_dup and check_feasibility(pt, problem.constraints):
            feasible_vertices.append((float(pt[0]), float(pt[1])))

    if not feasible_vertices:
        return {
            "status": "infeasible",
            "solutionType": "Infactible",
            "message": "El problema no tiene región factible."
        }

    # 4. Check for unbounded solution
    # Test a point far along the gradient direction of Z
    z_coeffs = problem.zCoefficients
    gradient = np.array(z_coeffs)
    
    if np.linalg.norm(gradient) > 1e-9:
        if problem.objective == 'max':
            direction = gradient
        else:
            direction = -gradient
        
        # Normalize and test a very far point
        direction_norm = direction / np.linalg.norm(direction)
        # Start from the centroid of feasible vertices
        cx = sum(v[0] for v in feasible_vertices) / len(feasible_vertices)
        cy = sum(v[1] for v in feasible_vertices) / len(feasible_vertices)
        
        far_point = (cx + direction_norm[0] * 1e6, cy + direction_norm[1] * 1e6)
        if far_point[0] >= 0 and far_point[1] >= 0 and check_feasibility(far_point, problem.constraints):
            return {
                "status": "unbounded",
                "solutionType": "No Acotada",
                "message": "La solución es no acotada. La función objetivo puede crecer (o decrecer) sin límite dentro de la región factible."
            }

    # 5. Evaluate Z at vertices
    evaluations = []
    optimal_val = None
    optimal_point = None
    
    for v in feasible_vertices:
        z = z_coeffs[0] * v[0] + z_coeffs[1] * v[1]
        evaluations.append({
            "x1": v[0],
            "x2": v[1],
            "z": z
        })
        
        if optimal_val is None:
            optimal_val = z
            optimal_point = v
        else:
            if problem.objective == 'max' and z > optimal_val:
                optimal_val = z
                optimal_point = v
            elif problem.objective == 'min' and z < optimal_val:
                optimal_val = z
                optimal_point = v

    # 6. Classify the solution type
    # Count how many vertices share the optimal Z value
    optimal_vertices = [e for e in evaluations if abs(e["z"] - optimal_val) < 1e-6]
    
    # Check for degeneracy: a vertex is degenerate if more than 2 constraints
    # are active (satisfied as equality) at that point (in 2D, only 2 are needed)
    def count_active_constraints(point, constraints):
        active = 0
        x, y = point
        # Check original constraints
        for c in constraints:
            val = c.coefficients[0] * x + c.coefficients[1] * y
            if abs(val - c.rhs) < 1e-5:
                active += 1
        # Check non-negativity
        if abs(x) < 1e-5:
            active += 1
        if abs(y) < 1e-5:
            active += 1
        return active

    is_degenerate = False
    for v in feasible_vertices:
        if count_active_constraints(v, problem.constraints) > 2:
            is_degenerate = True
            break

    if len(optimal_vertices) > 1:
        solution_type = "Óptima Múltiple (Soluciones Alternativas)"
        if is_degenerate:
            solution_type = "Óptima Múltiple y Degenerada"
    elif is_degenerate:
        solution_type = "Óptima Única Degenerada"
    else:
        solution_type = "Óptima Única"

    # 7. Generate Matplotlib Graphic
    plt.figure(figsize=(8, 6))
    plt.style.use('dark_background') # Better fits the premium UI
    
    # Set limits
    max_x = max(v[0] for v in feasible_vertices) if feasible_vertices else 10
    max_y = max(v[1] for v in feasible_vertices) if feasible_vertices else 10
    # Add some margin
    xlim = max_x * 1.5 if max_x > 0 else 10
    ylim = max_y * 1.5 if max_y > 0 else 10
    
    # Draw constraints lines
    x_vals = np.linspace(0, xlim, 400)
    colors = matplotlib.colormaps['Set2'](np.linspace(0, 1, len(problem.constraints)))
    
    for idx, c in enumerate(problem.constraints):
        a1, a2 = c.coefficients
        b = c.rhs
        if abs(a2) > 1e-6:
            y_vals = (b - a1 * x_vals) / a2
            plt.plot(x_vals, y_vals, label=f"R{idx+1}: {a1}x1 + {a2}x2 {c.operator} {b}", color=colors[idx], alpha=0.7)
        elif abs(a1) > 1e-6:
            x_val = b / a1
            plt.axvline(x=x_val, label=f"R{idx+1}: {a1}x1 {c.operator} {b}", color=colors[idx], alpha=0.7)

    # Shade feasible region
    if len(feasible_vertices) >= 3:
        sorted_verts = sort_vertices_ccw(feasible_vertices)
        poly = plt.Polygon(sorted_verts, closed=True, color='#3b82f6', alpha=0.3, label='Región Factible')
        plt.gca().add_patch(poly)
    elif len(feasible_vertices) == 2:
        plt.plot([feasible_vertices[0][0], feasible_vertices[1][0]], 
                 [feasible_vertices[0][1], feasible_vertices[1][1]], color='#3b82f6', linewidth=4, label='Región Factible')
    elif len(feasible_vertices) == 1:
        plt.plot(feasible_vertices[0][0], feasible_vertices[0][1], 'ro', markersize=10, label='Punto Único Factible')

    # Mark optimal point(s)
    if len(optimal_vertices) > 1:
        for ov in optimal_vertices:
            plt.plot(ov["x1"], ov["x2"], marker='*', color='#facc15', markersize=15)
        plt.plot([], [], marker='*', color='#facc15', markersize=15, label=f'Óptimos (Z={optimal_val:.2f})', linestyle='None')
    else:
        plt.plot(optimal_point[0], optimal_point[1], marker='*', color='#facc15', markersize=15, label=f'Óptimo (Z={optimal_val:.2f})')

    plt.xlim(0, xlim)
    plt.ylim(0, ylim)
    plt.xlabel('x1')
    plt.ylabel('x2')
    plt.title('Método Gráfico')
    plt.legend(loc='upper right', bbox_to_anchor=(1.3, 1))
    plt.grid(True, linestyle='--', alpha=0.2)
    
    plt.tight_layout()

    # Convert to base64
    buf = io.BytesIO()
    plt.savefig(buf, format='png', transparent=True)
    buf.seek(0)
    img_base64 = base64.b64encode(buf.read()).decode('utf-8')
    plt.close()

    return {
        "status": "optimal",
        "solutionType": solution_type,
        "zValue": optimal_val,
        "solution": {"x1": optimal_point[0], "x2": optimal_point[1]},
        "vertices": evaluations,
        "graphicBase64": img_base64
    }

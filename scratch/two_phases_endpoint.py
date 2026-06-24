@app.post("/two_phases")
def solve_two_phases(problem: LPProblem):
    if problem.method != "two_phases":
        raise HTTPException(status_code=400, detail="Endpoint exclusivo para el método de Dos Fases.")
        
    num_vars = problem.variables
    constraints = problem.constraints
    
    var_names = [f"x{i+1}" for i in range(num_vars)]
    slack_surplus_vars = []
    artificial_vars = []
    
    for i, c in enumerate(constraints):
        if c.operator == "<=":
            slack_surplus_vars.append(f"s{i+1}")
        elif c.operator == ">=":
            slack_surplus_vars.append(f"e{i+1}")
            artificial_vars.append(f"a{i+1}")
        elif c.operator == "=":
            artificial_vars.append(f"a{i+1}")
            
    headers = ["Z"] + var_names + slack_surplus_vars + artificial_vars + ["Sol"]
    cols = len(headers)
    rows = 1 + len(constraints)
    
    tableau = [[Fraction(0) for _ in range(cols)] for _ in range(rows)]
    basic_vars = []
    
    for i, c in enumerate(constraints):
        row = i + 1
        for j in range(num_vars):
            tableau[row][1+j] = Fraction(c.coefficients[j])
        
        tableau[row][-1] = Fraction(c.rhs)
        
        if c.operator == "<=":
            var_name = f"s{i+1}"
            col_idx = headers.index(var_name)
            tableau[row][col_idx] = Fraction(1)
            basic_vars.append(var_name)
        elif c.operator == ">=":
            var_name_e = f"e{i+1}"
            var_name_a = f"a{i+1}"
            col_idx_e = headers.index(var_name_e)
            col_idx_a = headers.index(var_name_a)
            tableau[row][col_idx_e] = Fraction(-1)
            tableau[row][col_idx_a] = Fraction(1)
            basic_vars.append(var_name_a)
        elif c.operator == "=":
            var_name = f"a{i+1}"
            col_idx = headers.index(var_name)
            tableau[row][col_idx] = Fraction(1)
            basic_vars.append(var_name)
            
    iterations = []
    def capture_iteration(entering_idx, leaving_idx, pivot_row, pivot_val, phase):
        iterations.append({
            "phase": phase,
            "basic_vars": ["Z"] + basic_vars.copy(),
            "headers": headers.copy(),
            "matrix": [[format_fraction(x) for x in row] for row in tableau],
            "entering": headers[entering_idx] if entering_idx else None,
            "leaving": basic_vars[pivot_row-1] if pivot_row else None,
            "pivot": format_fraction(pivot_val) if pivot_val else None,
            "entering_col_idx": entering_idx,
            "leaving_row_idx": pivot_row
        })
    
    if artificial_vars:
        tableau[0][0] = Fraction(1)
        for a_var in artificial_vars:
            col_idx = headers.index(a_var)
            tableau[0][col_idx] = Fraction(1)
            
        for i, bv in enumerate(basic_vars):
            if bv in artificial_vars:
                row = i + 1
                for j in range(cols):
                    tableau[0][j] -= tableau[row][j]
                    
        capture_iteration(None, None, None, None, 1)
        
        while True:
            z_row = tableau[0][1:-1]
            if all(x >= 0 for x in z_row):
                break
            
            min_val = min(z_row)
            entering_col = z_row.index(min_val) + 1
            
            ratios = []
            for i in range(1, rows):
                coef = tableau[i][entering_col]
                if coef > 0:
                    rhs = tableau[i][-1]
                    ratios.append((rhs / coef, i))
                    
            if not ratios:
                iterations[-1]["entering"] = headers[entering_col]
                return {"status": "unbounded", "iterations": iterations, "message": "Solución No Acotada en Fase 1."}
                
            ratios.sort(key=lambda x: x[0])
            pivot_row = ratios[0][1]
            pivot_val = tableau[pivot_row][entering_col]
            
            iterations[-1]["entering"] = headers[entering_col]
            iterations[-1]["leaving"] = basic_vars[pivot_row-1]
            iterations[-1]["pivot"] = format_fraction(pivot_val)
            iterations[-1]["entering_col_idx"] = entering_col
            iterations[-1]["leaving_row_idx"] = pivot_row
            
            tableau[pivot_row] = [x / pivot_val for x in tableau[pivot_row]]
            for i in range(rows):
                if i != pivot_row:
                    factor = tableau[i][entering_col]
                    tableau[i] = [tableau[i][j] - factor * tableau[pivot_row][j] for j in range(cols)]
                    
            basic_vars[pivot_row-1] = headers[entering_col]
            capture_iteration(None, None, None, None, 1)
            
        if tableau[0][-1] < -1e-9:
            return {"status": "infeasible", "iterations": iterations, "message": "El problema no tiene región factible. El valor de W no es 0 en la Fase 1."}
            
    cols_to_remove = [headers.index(a) for a in artificial_vars]
    cols_to_remove.sort(reverse=True)
    
    for row in range(rows):
        for col_idx in cols_to_remove:
            tableau[row].pop(col_idx)
    
    for col_idx in cols_to_remove:
        headers.pop(col_idx)
        
    cols = len(headers)
    
    tableau[0] = [Fraction(0) for _ in range(cols)]
    tableau[0][0] = Fraction(1)
    
    for i in range(num_vars):
        val = Fraction(problem.zCoefficients[i])
        if problem.objective == 'max':
            tableau[0][1+i] = -val
        else:
            tableau[0][1+i] = val
            
    for i, bv in enumerate(basic_vars):
        col_idx = headers.index(bv)
        factor = tableau[0][col_idx]
        if factor != 0:
            row = i + 1
            for j in range(cols):
                tableau[0][j] -= factor * tableau[row][j]
                
    capture_iteration(None, None, None, None, 2)
    
    while True:
        z_row = tableau[0][1:-1]
        if all(x >= 0 for x in z_row):
            break
            
        min_val = min(z_row)
        entering_col = z_row.index(min_val) + 1
        
        ratios = []
        for i in range(1, rows):
            coef = tableau[i][entering_col]
            if coef > 0:
                rhs = tableau[i][-1]
                ratios.append((rhs / coef, i))
                
        if not ratios:
            iterations[-1]["entering"] = headers[entering_col]
            return {"status": "unbounded", "iterations": iterations, "message": "Solución No Acotada en Fase 2."}
            
        ratios.sort(key=lambda x: x[0])
        pivot_row = ratios[0][1]
        pivot_val = tableau[pivot_row][entering_col]
        
        iterations[-1]["entering"] = headers[entering_col]
        iterations[-1]["leaving"] = basic_vars[pivot_row-1]
        iterations[-1]["pivot"] = format_fraction(pivot_val)
        iterations[-1]["entering_col_idx"] = entering_col
        iterations[-1]["leaving_row_idx"] = pivot_row
        
        tableau[pivot_row] = [x / pivot_val for x in tableau[pivot_row]]
        for i in range(rows):
            if i != pivot_row:
                factor = tableau[i][entering_col]
                tableau[i] = [tableau[i][j] - factor * tableau[pivot_row][j] for j in range(cols)]
                
        basic_vars[pivot_row-1] = headers[entering_col]
        capture_iteration(None, None, None, None, 2)
        
    is_degenerate = False
    for i, bv in enumerate(basic_vars):
        if float(tableau[i+1][-1]) == 0.0:
            is_degenerate = True
            break
            
    is_multiple = False
    z_row = tableau[0][1:-1]
    for j, val in enumerate(z_row):
        var_name = headers[j+1]
        if var_name not in basic_vars and float(val) == 0.0:
            is_multiple = True
            break

    opt_val = float(tableau[0][-1])
    if problem.objective == 'min':
        opt_val = -opt_val
        
    solution = {}
    for j in range(1, len(headers)-1):
        var_name = headers[j]
        if var_name in basic_vars:
            row_idx = basic_vars.index(var_name) + 1
            solution[var_name] = float(tableau[row_idx][-1])
        else:
            solution[var_name] = 0.0

    return {
        "status": "optimal",
        "solutionType": "Óptima Múltiple" if is_multiple else "Óptima Única",
        "isDegenerate": is_degenerate,
        "isMultiple": is_multiple,
        "zValue": opt_val,
        "solution": solution,
        "iterations": iterations
    }

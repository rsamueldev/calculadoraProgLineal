document.addEventListener('DOMContentLoaded', () => {
    const numVariablesInput = document.getElementById('numVariables');
    const numConstraintsInput = document.getElementById('numConstraints');
    const methodTypeSelect = document.getElementById('methodType');
    
    const objectiveInputsDiv = document.getElementById('objectiveInputs');
    const constraintsInputsDiv = document.getElementById('constraintsInputs');
    
    const btnSolve = document.getElementById('btnSolve');
    const loadingState = document.getElementById('loading-state');
    const resultsSection = document.getElementById('results-section');
    const resultsContent = document.getElementById('results-content');
    
    const btnViewTable = document.getElementById('btn-view-table');
    const btnViewSummary = document.getElementById('btn-view-summary');
    const resultsTitle = document.getElementById('results-title');

    function renderInputs() {
        const numVars = parseInt(numVariablesInput.value) || 2;
        const numConsts = parseInt(numConstraintsInput.value) || 2;

        // Limitar opciones de método
        if (numVars > 2) {
            if (methodTypeSelect.value === 'graphic') {
                methodTypeSelect.value = 'simplex';
            }
            methodTypeSelect.options[0].disabled = true; // disable graphic
        } else {
            methodTypeSelect.options[0].disabled = false;
        }

        // --- Render Objective Function ---
        objectiveInputsDiv.innerHTML = '';
        for (let i = 1; i <= numVars; i++) {
            objectiveInputsDiv.innerHTML += `
                <input type="number" class="var-input" id="obj_x${i}" value="0" step="any">
                <span>x<sub>${i}</sub></span>
                ${i < numVars ? '<span>+</span>' : ''}
            `;
        }

        // --- Render Constraints ---
        constraintsInputsDiv.innerHTML = '';
        for (let j = 1; j <= numConsts; j++) {
            let rowHtml = `<div class="dynamic-row" id="const_row_${j}">`;
            for (let i = 1; i <= numVars; i++) {
                rowHtml += `
                    <input type="number" class="var-input const-coef" data-row="${j}" data-col="${i}" value="0" step="any">
                    <span>x<sub>${i}</sub></span>
                    ${i < numVars ? '<span>+</span>' : ''}
                `;
            }
            rowHtml += `
                <select class="const-op" data-row="${j}">
                    <option value="<=">&le;</option>
                    <option value=">=">&ge;</option>
                    <option value="=">=</option>
                </select>
                <input type="number" class="var-input const-rhs" data-row="${j}" value="0" step="any">
            </div>`;
            constraintsInputsDiv.innerHTML += rowHtml;
        }
    }

    numVariablesInput.addEventListener('input', renderInputs);
    numConstraintsInput.addEventListener('input', renderInputs);
    
    // Initial render
    renderInputs();

    btnSolve.addEventListener('click', async () => {
        const numVars = parseInt(numVariablesInput.value);
        const numConsts = parseInt(numConstraintsInput.value);
        
        // Recoger Z
        const zCoefficients = [];
        for (let i = 1; i <= numVars; i++) {
            zCoefficients.push(parseFloat(document.getElementById(`obj_x${i}`).value) || 0);
        }

        // Recoger Restricciones
        const constraints = [];
        for (let j = 1; j <= numConsts; j++) {
            const rowCoefs = [];
            for (let i = 1; i <= numVars; i++) {
                const input = document.querySelector(`.const-coef[data-row="${j}"][data-col="${i}"]`);
                rowCoefs.push(parseFloat(input.value) || 0);
            }
            const op = document.querySelector(`.const-op[data-row="${j}"]`).value;
            const rhs = parseFloat(document.querySelector(`.const-rhs[data-row="${j}"]`).value) || 0;
            
            constraints.push({
                coefficients: rowCoefs,
                operator: op,
                rhs: rhs
            });
        }

        const payload = {
            objective: document.getElementById('objectiveType').value,
            zCoefficients: zCoefficients,
            constraints: constraints,
            variables: numVars,
            method: methodTypeSelect.value
        };

        // Mostrar Loader
        resultsSection.classList.add('hidden');
        loadingState.classList.remove('hidden');
        
        // Desplazar hacia abajo suavemente para ver el loader
        loadingState.scrollIntoView({ behavior: 'smooth', block: 'center' });

        try {
            const response = await fetch('/api/solve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            
            // Simular un pequeño retardo extra para apreciar la animación premium si la respuesta es muy rápida
            setTimeout(() => {
                loadingState.classList.add('hidden');
                resultsSection.classList.remove('hidden');
                
                renderResults(data, payload.method);
                
                resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 800);
            
        } catch (error) {
            loadingState.classList.add('hidden');
            alert('Error conectando con el backend: ' + error.message);
        }
    });

    let currentSimplexIteration = 0;
    let simplexData = [];
    let currentData = null;
    let currentMethod = null;

    if(btnViewTable && btnViewSummary) {
        btnViewTable.addEventListener('click', () => {
            if(btnViewTable.classList.contains('active')) return;
            btnViewTable.classList.add('active');
            btnViewSummary.classList.remove('active');
            if(resultsTitle) resultsTitle.innerText = "Visualización";
            if(currentData) {
                if(currentMethod === 'simplex' || currentMethod === 'two_phases') {
                    renderSimplexTable();
                } else {
                    renderGraphicView(currentData);
                }
            }
        });

        btnViewSummary.addEventListener('click', () => {
            if(btnViewSummary.classList.contains('active')) return;
            btnViewSummary.classList.add('active');
            btnViewTable.classList.remove('active');
            if(resultsTitle) resultsTitle.innerText = "Resultados";
            if(currentData) {
                renderSummary(currentData);
            }
        });
    }

    function renderResults(data, method) {
        resultsContent.innerHTML = ''; // Limpiar resultados anteriores
        currentData = data;
        currentMethod = method;
        
        if(btnViewTable) btnViewTable.style.display = 'inline-flex';
        if(btnViewSummary) btnViewSummary.style.display = 'inline-flex';
        
        if (data.status === 'unbounded') {
            let html = `<div style="text-align: center; padding: 0.75rem;">`;
            html += `<span class="solution-badge infeasible"><span class="badge-dot"></span>Solución No Acotada</span>`;
            html += `<h3 style="color: var(--text-pivot); margin-bottom: 0.75rem; font-size: 1.1rem;">Solución No Acotada</h3>`;
            html += `<p style="color: var(--text-secondary); font-size: 0.85rem;">${data.message}</p>`;
            html += `</div>`;
            resultsContent.innerHTML = html;
            return;
        } else if (data.status === 'infeasible') {
            let html = `<div style="text-align: center; padding: 0.75rem;">`;
            html += `<span class="solution-badge infeasible"><span class="badge-dot"></span>Infactible</span>`;
            html += `<h3 style="color: var(--color-leave); margin-bottom: 0.75rem; font-size: 1.1rem;">Problema Infactible</h3>`;
            html += `<p style="color: var(--text-secondary); font-size: 0.85rem;">${data.message || 'No existe región factible que cumpla todas las restricciones.'}</p>`;
            html += `</div>`;
            resultsContent.innerHTML = html;
            return;
        }

        if (method === 'simplex' || method === 'two_phases') {
            simplexData = data.iterations || [];
            currentSimplexIteration = 0;
        }

        // Render depending on which tab is active
        if(btnViewSummary && btnViewSummary.classList.contains('active')) {
            renderSummary(currentData);
        } else {
            if (method === 'simplex' || method === 'two_phases') {
                renderSimplexTable();
            } else {
                renderGraphicView(currentData);
            }
        }
    }

    function renderGraphicView(data) {
            let html = `<div style="text-align: center; padding: 0.75rem;">`;
            
            // Badge de tipo de solución (viene clasificado del backend)
            const statusLabel = data.solutionType || data.status || 'Desconocido';
            const badgeClass = data.status === 'optimal' ? 'optimal' 
                             : data.status === 'unbounded' ? 'infeasible' 
                             : 'infeasible';
            html += `<span class="solution-badge ${badgeClass}"><span class="badge-dot"></span>${statusLabel}</span>`;

            if (data.status === 'optimal' && data.graphicBase64) {
                html += `
                    <h3 style="color: var(--accent-primary); margin-bottom: 0.5rem; font-size: 1.1rem;">Z = ${data.zValue}</h3>
                    <p style="color: var(--text-secondary); margin-bottom: 1rem; font-size: 0.85rem;">x₁ = ${data.solution.x1}, x₂ = ${data.solution.x2}</p>
                    <div style="background: rgba(0,0,0,0.3); padding: 0.75rem; border-radius: var(--radius-md); display: inline-block; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">
                        <img src="data:image/png;base64,${data.graphicBase64}" alt="Gráfica del Modelo" style="max-width: 100%; height: auto; border-radius: 6px;">
                    </div>
                `;
                
                // Mostrar vértices
                if (data.vertices && data.vertices.length > 0) {
                    html += `<div style="margin-top: 1.25rem; text-align: left;">
                        <h4 style="color: var(--text-primary); margin-bottom: 0.5rem; font-size: 0.9rem;">Vértices Evaluados</h4>
                        <div class="table-responsive">
                            <table style="width: 100%; max-width: 400px; margin: 0 auto; font-size: 0.85rem;">
                                <thead>
                                    <tr><th>x₁</th><th>x₂</th><th>Z</th></tr>
                                </thead>
                                <tbody>
                    `;
                    data.vertices.forEach(v => {
                        const isOptimal = (v.x1 === data.solution.x1 && v.x2 === data.solution.x2 && v.z === data.zValue);
                        html += `<tr style="${isOptimal ? 'background: rgba(16, 185, 129, 0.1); border-left: 3px solid var(--color-enter);' : ''}">
                            <td>${round(v.x1)}</td>
                            <td>${round(v.x2)}</td>
                            <td style="${isOptimal ? 'font-weight: bold; color: var(--color-enter);' : ''}">${round(v.z)}</td>
                        </tr>`;
                    });
                    html += `</tbody></table></div></div>`;
                }
            } else {
                 html += `<pre style="margin-top: 0.75rem; text-align: left; font-size: 0.8rem;">${JSON.stringify(data, null, 2)}</pre>`;
            }
            html += `</div>`;
            resultsContent.innerHTML = html;
    }

    function round(num) {
        return Math.round(num * 1000) / 1000;
    }

    function renderSummary(data) {
        if (!data) return;
        
        let typeStr = data.solutionType || 'Única';
        typeStr = typeStr.replace('Óptima ', '').replace('Óptima', '').trim();
        if (typeStr === '(Simplex)' || typeStr === '') typeStr = 'Única';

        const solutionVars = Object.entries(data.solution)
            .map(([k,v]) => `${k}=${round(v)}`)
            .join(', ');
            
        const isDegenerate = data.isDegenerate ? 'Sí' : 'No';
        
        const html = `
            <div class="summary-card" style="background: rgba(0,0,0,0.2); border-radius: 8px; border: 1px solid rgba(255,255,255,0.05); overflow: hidden;">
                <table class="summary-table" style="width: 100%; border-collapse: collapse; text-align: left;">
                    <tbody>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500; width: 40%;">Valor óptimo</td>
                            <td style="padding: 1.25rem;">${round(data.zValue)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500;">Variables</td>
                            <td style="padding: 1.25rem;">${solutionVars}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500;">Tipo de solución</td>
                            <td style="padding: 1.25rem;">${typeStr}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500;">Factibilidad</td>
                            <td style="padding: 1.25rem;">Factible</td>
                        </tr>
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500;">Acotamiento</td>
                            <td style="padding: 1.25rem;">Sí</td>
                        </tr>
                        <tr>
                            <td style="padding: 1.25rem; color: var(--accent-primary); font-weight: 500;">Degeneración</td>
                            <td style="padding: 1.25rem;">${isDegenerate}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
        resultsContent.innerHTML = html;
    }

    function renderSimplexTable() {
        if (!simplexData || simplexData.length === 0) return;
        
        const it = simplexData[currentSimplexIteration];
        const total = simplexData.length - 1;
        
        let phaseStr = it.phase ? `[Fase ${it.phase}] ` : '';
        let headerText = currentSimplexIteration === 0 ? "Tabla Inicial" : "Iteración " + currentSimplexIteration;
        if (currentSimplexIteration === total && it.entering === null) {
            headerText = "Tabla Óptima";
        }
        headerText = phaseStr + headerText;
        
        let infoHtml = "";
        if (it.entering) {
            infoHtml = ` | Entra: <strong class="text-enter" style="color: #10b981;">${it.entering}</strong> | Sale: <strong class="text-leave" style="color: #ef4444;">${it.leaving}</strong> | Pivote: <strong class="text-pivot" style="color: #facc15;">${it.pivot}</strong>`;
        } else if (currentSimplexIteration === total) {
            infoHtml = ` | <strong style="color: #10b981;">Solución Óptima Encontrada</strong>`;
        }
        
        let theadHtml = "<tr><th>V.B.</th>";
        it.headers.slice(1).forEach(h => {
            let cls = "";
            if (h === it.entering) cls = 'style="color: #10b981;"';
            theadHtml += `<th ${cls}>${h}</th>`;
        });
        theadHtml += "</tr>";
        
        let tbodyHtml = "";
        it.matrix.forEach((row, rIdx) => {
            let trClass = "";
            let basicVar = it.basic_vars[rIdx];
            
            if (rIdx === it.leaving_row_idx && rIdx !== 0) {
                trClass = 'class="row-leave" style="background: rgba(239, 68, 68, 0.1);"';
            }
            
            let rowHtml = `<tr ${trClass}>`;
            
            // Basic var col
            let bvStyle = "";
            if (basicVar === it.leaving) bvStyle = 'style="color: #ef4444;"';
            else if (basicVar === 'Z') bvStyle = 'style="color: #3b82f6; font-weight: bold;"';
            rowHtml += `<td ${bvStyle}>${basicVar}</td>`;
            
            row.slice(1).forEach((cell, cIdx) => {
                let actualColIdx = cIdx + 1;
                let cellClass = "";
                let cellStyle = "";
                
                if (actualColIdx === it.entering_col_idx) {
                    if (rIdx === it.leaving_row_idx) {
                        cellClass = 'class="cell-pivot"';
                        cellStyle = 'style="background: rgba(250, 204, 21, 0.2); color: #facc15; font-weight: bold;"';
                    } else {
                        cellClass = 'class="col-enter"';
                        cellStyle = 'style="background: rgba(16, 185, 129, 0.1);"';
                    }
                }
                
                rowHtml += `<td ${cellClass} ${cellStyle}>${cell}</td>`;
            });
            
            rowHtml += "</tr>";
            tbodyHtml += rowHtml;
        });
        
        const html = `
            <div class="iteration-card">
                <div class="iteration-header" style="background: rgba(0,0,0,0.3); padding: 1rem; border-radius: 8px 8px 0 0; border-bottom: 1px solid rgba(255,255,255,0.1); margin-bottom: 0;">
                    <span style="font-size: 1.1rem;">> <strong>${headerText}:</strong>${infoHtml}</span>
                </div>
                <div class="table-responsive" style="margin-top: 0; border-top-left-radius: 0; border-top-right-radius: 0;">
                    <table>
                        <thead>${theadHtml}</thead>
                        <tbody>${tbodyHtml}</tbody>
                    </table>
                </div>
                <div class="pagination-controls" style="display: flex; justify-content: center; align-items: center; gap: 1.5rem; padding: 1rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-top: 1rem;">
                    <button id="btn-first" class="icon-btn" ${currentSimplexIteration === 0 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>|&lt;&lt;</button>
                    <button id="btn-prev" class="icon-btn" ${currentSimplexIteration === 0 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>&lt;</button>
                    <span id="page-indicator" style="font-weight: bold; color: var(--accent-primary);">${currentSimplexIteration} / ${total}</span>
                    <button id="btn-next" class="icon-btn" ${currentSimplexIteration === total ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>&gt;</button>
                    <button id="btn-last" class="icon-btn" ${currentSimplexIteration === total ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>&gt;&gt;|</button>
                </div>
            </div>
        `;
        
        resultsContent.innerHTML = html;
        
        // Attach event listeners
        document.getElementById('btn-first').addEventListener('click', () => { currentSimplexIteration = 0; renderSimplexTable(); });
        document.getElementById('btn-prev').addEventListener('click', () => { if (currentSimplexIteration > 0) currentSimplexIteration--; renderSimplexTable(); });
        document.getElementById('btn-next').addEventListener('click', () => { if (currentSimplexIteration < total) currentSimplexIteration++; renderSimplexTable(); });
        document.getElementById('btn-last').addEventListener('click', () => { currentSimplexIteration = total; renderSimplexTable(); });
    }
});

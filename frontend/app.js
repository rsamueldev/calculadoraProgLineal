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

    function renderResults(data, method) {
        resultsContent.innerHTML = ''; // Limpiar resultados anteriores
        
        if (method === 'simplex' || method === 'two_phases') {
            // Renderizar tabla Simplex mockeada para la demostración visual premium
            renderSimplexTableMock(data);
        } else {
            // Renderizar Gráfico
            resultsContent.innerHTML = `
                <div style="text-align: center; padding: 2rem;">
                    <p style="color: var(--text-secondary); margin-bottom: 1rem;">Gráfica del Modelo</p>
                    <div style="width: 100%; height: 300px; background: rgba(0,0,0,0.2); border: 1px dashed var(--border-glass); display: flex; align-items: center; justify-content: center; border-radius: var(--radius-md);">
                        <span style="color: var(--text-secondary);">[Área de renderizado de Chart.js / D3.js]</span>
                    </div>
                    <pre style="margin-top: 1rem; text-align: left;">${JSON.stringify(data, null, 2)}</pre>
                </div>
            `;
        }
    }

    function renderSimplexTableMock(data) {
        // Esta es una plantilla visual basada en la imagen de referencia para mostrar el potencial del diseño premium.
        // En una implementación real, iteraría sobre data.iterations.
        const mockHtml = `
            <div class="iteration-card">
                <div class="iteration-header">
                    <span>> <strong>Iteración 3:</strong></span>
                    <span>Entra: <span class="text-enter">x2</span></span>
                    <span>Sale: <span class="text-leave">s2</span></span>
                    <span>Pivote: <span class="text-pivot">4/3</span></span>
                </div>
                <div class="table-responsive">
                    <table>
                        <thead>
                            <tr>
                                <th>V.B.</th>
                                <th>x1</th>
                                <th>x2</th>
                                <th>s1</th>
                                <th>s2</th>
                                <th>s3</th>
                                <th>s4</th>
                                <th>Sol</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Z</td>
                                <td>0</td>
                                <td>-2/3</td>
                                <td>5/6</td>
                                <td>0</td>
                                <td>0</td>
                                <td>0</td>
                                <td>20</td>
                            </tr>
                            <tr>
                                <td>x1</td>
                                <td>1</td>
                                <td>2/3</td>
                                <td>1/6</td>
                                <td>0</td>
                                <td>0</td>
                                <td>0</td>
                                <td>4</td>
                            </tr>
                            <tr class="row-leave">
                                <td>s2</td>
                                <td>0</td>
                                <td class="cell-pivot">4/3</td>
                                <td>-1/6</td>
                                <td>1</td>
                                <td>0</td>
                                <td>0</td>
                                <td>2</td>
                            </tr>
                            <tr>
                                <td>s3</td>
                                <td>0</td>
                                <td class="col-enter">5/3</td>
                                <td>1/6</td>
                                <td>0</td>
                                <td>1</td>
                                <td>0</td>
                                <td>5</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div style="padding: 1rem; text-align: center; color: var(--text-secondary);">
                    <p style="font-size: 0.85rem; margin-bottom: 0.5rem;">Resultado real devuelto por el backend:</p>
                    <pre style="text-align: left;">${JSON.stringify(data, null, 2)}</pre>
                </div>
            </div>
        `;
        resultsContent.innerHTML = mockHtml;
    }
});

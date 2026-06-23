document.addEventListener('DOMContentLoaded', () => {
    const numVariablesInput = document.getElementById('numVariables');
    const numConstraintsInput = document.getElementById('numConstraints');
    const methodTypeSelect = document.getElementById('methodType');
    
    const objectiveInputsDiv = document.getElementById('objectiveInputs');
    const constraintsInputsDiv = document.getElementById('constraintsInputs');
    
    const btnSolve = document.getElementById('btnSolve');
    const resultsSection = document.getElementById('resultsSection');
    const jsonResult = document.getElementById('jsonResult');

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

        try {
            const response = await fetch('/api/solve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            
            resultsSection.classList.remove('hidden');
            jsonResult.textContent = JSON.stringify(data, null, 2);
        } catch (error) {
            alert('Error conectando con el backend: ' + error.message);
        }
    });
});

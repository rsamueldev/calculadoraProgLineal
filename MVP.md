# Calculadora de Programación Lineal - Especificación

## 1. Introducción y Alcance

La calculadora permitirá a un usuario ingresar un problema de Programación Lineal (PL) estándar (función objetivo y conjunto de restricciones lineales) y obtendrá como resultado la solución óptima, el valor de la función objetivo y, de manera crucial, el paso a paso del algoritmo utilizado.

### Alcance funcional del MVP

* **Método Gráfico:** Disponible exclusivamente para problemas de 2 variables.
  * Visualización de la región factible.
  * Identificación de todos los vértices.
  * Cálculo y marcado del punto óptimo.
  * Generación de un gráfico exportable (en formato de imagen embebida).
* **Método Simplex:** Disponible para problemas de 2 o más variables (limitado a 5 por usabilidad en el frontend).
  * Manejo de restricciones de tipo: Menor o igual (≤), Mayor o igual (≥) e Igualdad (=).
  * Implementación del Método de las Dos Fases para garantizar la convergencia y manejar variables artificiales.
  * Visualización de todas las tablas (tableaux) generadas en cada iteración.
  * Detección de casos especiales: Solución Infactible y Solución Ilimitada (no acotada).

---

## 2. Arquitectura Propuesta (Dos Capas + Frontend)

Se opta por una arquitectura desacoplada que separa la lógica de negocio matemática de la orquestación y la presentación. Esto permite escalar, probar y mantener cada componente de forma independiente.

* **Capa 1: Frontend (Cliente Web).**
  * Servido como una aplicación estática (HTML, CSS y JavaScript vanilla o framework ligero).
  * Su función es capturar los datos del problema, renderizar dinámicamente los campos de entrada y mostrar los resultados (tablas iterativas e imágenes) de forma amigable.

* **Capa 2: Backend Orquestador (API Gateway).**
  * Implementado con NestJS.
  * Actúa como el punto de entrada único para el Frontend.
  * Funciones: Validar la estructura de los datos entrantes (usando DTOs), decidir a qué motor matemático derivar la petición según el número de variables, y formatear la respuesta para el Frontend. También sirve los archivos estáticos del Frontend.

* **Capa 3: Motor Matemático (Core de Cálculo).**
  * Implementado en Python con FastAPI.
  * Justificación: Python posee bibliotecas nativas insuperables para cálculo numérico (NumPy) y generación de gráficos (Matplotlib). Este motor expone endpoints internos (no públicos) para ejecutar el algoritmo Gráfico y el Simplex.

**Comunicación:** El Frontend solo habla con NestJS. NestJS habla con Python vía peticiones HTTP internas (lo que permite que ambos servicios estén en contenedores Docker separados).

---

## 3. Flujo de Datos (La "Ruta" del Problema)

1. **Ingreso:** El usuario completa el formulario en el Frontend (número de variables, tipo de objetivo, coeficientes de Z, operadores y términos independientes).
2. **Envío:** El Frontend empaqueta los datos en un objeto JSON estándar y lo envía al endpoint único del Backend NestJS.
3. **Enrutamiento interno:** NestJS recibe la petición. Lee el campo "número de variables".
   * Si es igual a 2, redirige la petición (proxy) al endpoint del motor Python especializado en método gráfico.
   * Si es mayor a 2, redirige la petición al endpoint del motor Python especializado en método Simplex.
4. **Procesamiento pesado:** Python ejecuta el algoritmo correspondiente, aplicando álgebra lineal y generando (en caso gráfico) el archivo de imagen en memoria.
5. **Respuesta:** Python devuelve un JSON enriquecido a NestJS (que incluye el estatus, la solución, el valor óptimo, el historial de iteraciones y, en su caso, la imagen en Base64).
6. **Renderizado:** NestJS reenvía este JSON al Frontend, que procesa la información y la pinta en el navegador (tablas dinámicas y etiqueta img con la imagen codificada).

---

## 4. Lógica Detallada del Motor Matemático

### A. Método Gráfico (2 variables)

La lógica interna se basa en geometría analítica y fuerza bruta controlada.

1. **Cálculo de vértices:** Se toman todas las restricciones (incluyendo las de no negatividad: X≥0, Y≥0). Se resuelven sistemas de ecuaciones lineales de 2x2 para cada par de rectas (intersecciones). Esto genera una lista de puntos candidatos.
2. **Filtrado de factibilidad:** Se evalúa cada punto candidato en todas las inecuaciones originales. Si cumple con todas (dentro de una tolerancia numérica pequeña), se considera un vértice de la región factible.
3. **Teorema Fundamental de la PL:** Se evalúa la función objetivo (Z = c1*X + c2*Y) en cada uno de los vértices filtrados.
4. **Selección del óptimo:** Se selecciona el vértice con el mayor valor de Z (si es maximización) o el menor (si es minimización).
5. **Generación del gráfico:** Se utiliza la biblioteca de trazado para dibujar las rectas de las restricciones, sombrear el área que cumple todas las inecuaciones (región factible) y marcar con un punto rojo el vértice óptimo. La imagen se convierte a un string en Base64 para ser transportada por JSON.

### B. Método Simplex (N variables)

Se implementa el algoritmo de la Dos Fases, considerado el estándar de oro para casos generales, ya que maneja sin problemas las variables artificiales.

* **Pre-procesamiento (Estandarización):** El motor convierte el problema ingresado a su "forma estándar".
  * Si la restricción es "≤", se añade una variable de holgura (coeficiente +1 en la fila, 0 en la función objetivo).
  * Si la restricción es "≥", se añade una variable de exceso (coeficiente -1) y una variable artificial (coeficiente +1).
  * Si la restricción es "=", se añade directamente una variable artificial.

* **Fase 1 (Minimización de artificiales):** Se construye una nueva función objetivo que busca minimizar la suma de las variables artificiales.
  * Se ejecuta el algoritmo Simplex sobre esta función auxiliar.
  * Si el valor óptimo de esta fase es mayor a cero (con tolerancia), el sistema declara el problema como **Infactible** y se detiene.

* **Fase 2 (Optimización real):** Si la Fase 1 es exitosa (suma de artificiales = 0), se eliminan las columnas de las variables artificiales y se restaura la función objetivo original del usuario (con sus coeficientes). Se ejecuta nuevamente el algoritmo Simplex.

* **Criterios de parada:**
  * **Óptimo:** Todos los coeficientes de la fila Z (en maximización) son mayores o iguales a cero.
  * **Ilimitado:** Si al buscar la columna pivote (la más negativa en Z), no se encuentra ningún coeficiente positivo en la columna para calcular la razón (cociente mínimo), se declara solución no acotada.

* **Almacenamiento del historial:** En cada iteración (tanto en Fase 1 como en Fase 2), se guarda una copia exacta de la matriz del tableau (con números decimales) en un arreglo. Este arreglo se envía en la respuesta final para que el usuario pueda ver la evolución paso a paso.

---

## 5. Contrato de Comunicación (API Interna)

Para que el Frontend y el Backend se entiendan, se define una estructura estándar de intercambio. Esta estructura consta de tres partes principales en la solicitud:

1. **Objetivo:** Un texto que indica "maximizar" o "minimizar".
2. **Coeficientes de la función Z:** Un arreglo de números (ej. `[3, 5]` para Z = 3x + 5y).
3. **Restricciones:** Un arreglo de objetos, donde cada objeto contiene:
   * Un arreglo de coeficientes (ej. `[1, 2]`).
   * El operador (que puede ser `"<="`, `">="` o `"="`).
   * El lado derecho (un número).
4. **Número de variables:** Un entero para que el Backend sepa qué ruta tomar.

La respuesta del servidor (éxito) siempre incluirá:

* **Estado:** `"optimal"`, `"infeasible"` o `"unbounded"`.
* **Valor de Z:** El número óptimo.
* **Solución:** Un objeto con los valores de las variables (ej. `x1=4`, `x2=2`).
* **Iteraciones (opcional):** Un arreglo con las tablas si se usó Simplex.
* **Gráfico (opcional):** Un string largo (Base64) si se usó el método gráfico.

---

## 6. Experiencia de Usuario (UI/UX) del Frontend

* **Formulario dinámico:** Al cambiar el número de variables (input numérico), el formulario debe actualizar automáticamente la cantidad de campos de entrada tanto para la función objetivo como para las restricciones, evitando que el usuario tenga que recargar la página.
* **Mínimo de restricciones:** Se establecerá un mínimo de 2 restricciones visibles (para evitar problemas vacíos), con un botón para añadir más dinámicamente.
* **Visualización del Simplex:** Los resultados se mostrarán en un sistema de "pestañas" o "acordeón", donde cada iteración se despliega mostrando la matriz del tableau con los números alineados. Se resaltará visualmente la columna y fila pivote para facilitar la comprensión didáctica.
* **Visualización del Gráfico:** La imagen generada por Python se mostrará con un tamaño responsivo. Debajo de la imagen, se listarán textualmente los vértices calculados y las coordenadas del punto óptimo.
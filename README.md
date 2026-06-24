# Calculadora de Programación Lineal

Calculadora avanzada diseñada para resolver problemas de programación lineal e investigación de operaciones. Permite la resolución de modelos matemáticos empleando los métodos:

- **Método Gráfico**: Para problemas de 2 variables, con visualización detallada de la región factible y el punto óptimo.
- **Método Simplex**: Resolución iterativa paso a paso para problemas de maximización y minimización.
- **Método de Dos Fases**: Para problemas que requieren variables artificiales debido a restricciones `>=` o `=`.

Esta herramienta está pensada para facilitar el aprendizaje y la resolución rápida de problemas complejos de optimización.

---

## 🏗 Arquitectura del Proyecto

El proyecto está dividido en tres componentes principales:

1. **Frontend (Vanilla JS/HTML/CSS)**: Interfaz de usuario intuitiva y moderna para la entrada de datos y visualización de resultados.
2. **Backend Intermediario (NestJS)**: API que gestiona las peticiones del frontend y coordina la comunicación.
3. **Motor Matemático (Python / FastAPI)**: Servicio especializado en realizar los cálculos intensivos, generar las gráficas y aplicar los algoritmos de optimización.

---

## 🚀 Guía de Instalación y Ejecución

Para ejecutar este proyecto en tu entorno local, necesitarás tener instalados **Node.js** (para el backend en Nest) y **Python 3** (para el motor matemático). Sigue los pasos a continuación para levantar cada uno de los servicios.

### 1. Motor Matemático (Python)

El motor matemático se encarga de resolver los algoritmos de Simplex, Gráfico y Dos Fases.

```bash
# 1. Navega a la carpeta del motor matemático
cd backend-math

# 2. (Opcional pero recomendado) Crea y activa un entorno virtual
python -m venv venv
# En Windows:
venv\Scripts\activate
# En Linux/Mac:
source venv/bin/activate

# 3. Instala las dependencias necesarias
pip install -r requirements.txt

# 4. Inicia el servidor de FastAPI con Uvicorn
uvicorn main:app --reload --port 8000
```
*El motor matemático se ejecutará en: `http://localhost:8000`*

### 2. API Backend (NestJS)

Este servicio actúa como puente entre la interfaz web y el motor matemático.

```bash
# 1. Abre una nueva terminal y navega a la carpeta del backend
cd backend-nest

# 2. Instala las dependencias de Node.js
npm install

# 3. Inicia el servidor en modo desarrollo
npm run start:dev
```
*El servidor NestJS se ejecutará (normalmente) en: `http://localhost:3000`*

### 3. Interfaz Web (Frontend)

El frontend está construido con tecnologías web estándar (Vanilla HTML, CSS, JS), por lo que no requiere compilación.

- Puedes simplemente abrir el archivo `index.html` ubicado en la carpeta `frontend/` en tu navegador web.
- Alternativamente, puedes usar una extensión como **Live Server** en VS Code o cualquier servidor HTTP simple (ej. `npx serve frontend` o `python -m http.server 5500 -d frontend`).

---

## 👨‍💻 Tecnologías Utilizadas

- **Frontend**: HTML5, CSS3, JavaScript (ES6+).
- **Backend (API)**: Node.js, NestJS, TypeScript.
- **Backend (Matemático)**: Python, FastAPI, NumPy, Matplotlib.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Motor Matemático - Calculadora PL")

# Permitir CORS temporalmente o para integraciones directas (aunque la llamada vendrá de NestJS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def health_check():
    return {"status": "ok", "message": "Motor Matemático Python operando correctamente."}

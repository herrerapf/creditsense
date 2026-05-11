# 🏦 Sistema de Predicción de Crédito — German Credit Dataset

## Estructura del Proyecto

```
credit_app/
│
├── app.py                  ← Backend Flask (rutas + lógica de predicción)
├── requirements.txt        ← Dependencias Python
├── README.md
│
├── modelos/                ← ⚠️  COLOCA TUS ARCHIVOS .pkl AQUÍ
│   ├── modelo_logistica.pkl
│   ├── scaler_logistica.pkl
│   ├── modelo_red_neuronal.pkl
│   └── scaler_red_neuronal.pkl
│
└── templates/
    └── index.html          ← Frontend Bootstrap 5
```

---

## ⚙️ Instalación y Ejecución en VS Code

### 1. Crear y activar entorno virtual

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 2. Instalar dependencias

```bash
pip install -r requirements.txt
```

### 3. Colocar los modelos

Copia tus 4 archivos `.pkl` dentro de la carpeta `modelos/`:
- `modelo_logistica.pkl`
- `scaler_logistica.pkl`
- `modelo_red_neuronal.pkl`
- `scaler_red_neuronal.pkl`

### 4. Ejecutar el servidor

```bash
python app.py
```

### 5. Abrir en el navegador

```
http://127.0.0.1:5000
```

---

## 🔑 Notas Importantes

### Escalado (CRÍTICO)
El backend aplica automáticamente el `scaler` correspondiente **antes** de cada predicción:
```python
X_scaled = scaler.transform(X)  # SIEMPRE antes de modelo.predict()
pred = modelo.predict(X_scaled)
```

### Orden de los 24 atributos
El vector enviado al modelo sigue el orden oficial del dataset UCI German Credit:

| # | Nombre interno            | Descripción                          |
|---|---------------------------|--------------------------------------|
| 1 | estado_cuenta_corriente   | Estado de la cuenta corriente        |
| 2 | duracion_meses            | Duración del crédito en meses        |
| 3 | historial_crediticio      | Historial de pagos                   |
| 4 | proposito                 | Propósito del crédito                |
| 5 | monto_credito             | Monto solicitado (DM)                |
| 6 | ahorros                   | Ahorros / bonos                      |
| 7 | empleo_actual             | Antigüedad laboral actual            |
| 8 | tasa_cuota                | Tasa de cuota sobre ingreso          |
| 9 | estado_civil_sexo         | Estado civil y sexo                  |
|10 | otros_deudores            | Otros deudores o garantes            |
|11 | residencia_actual         | Años en residencia actual            |
|12 | propiedad                 | Tipo de propiedad / activos          |
|13 | edad                      | Edad en años                         |
|14 | otros_planes_cuotas       | Otros planes de cuotas               |
|15 | vivienda                  | Tipo de vivienda                     |
|16 | creditos_existentes       | Número de créditos en el banco       |
|17 | trabajo                   | Categoría laboral                    |
|18 | personas_a_cargo          | Personas económicamente dependientes |
|19 | telefono                  | Tiene teléfono registrado            |
|20 | trabajador_extranjero     | Es trabajador extranjero             |
|21–24 | attr21–attr24          | Atributos adicionales del dataset    |

### Respuesta del API `/predecir`
```json
{
  "resultado":    "Crédito Confiable",
  "clase":        "confiable",
  "probabilidad": 87.34,
  "modelo_usado": "Regresión Logística"
}
```
- `clase` puede ser `"confiable"` (label 1) o `"riesgoso"` (label 2)
- `probabilidad` es el porcentaje de confianza; `null` si el modelo no soporta `predict_proba`
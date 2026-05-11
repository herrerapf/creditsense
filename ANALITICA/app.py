import os
import io
import base64
import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from flask import Flask, request, jsonify, render_template
from sklearn.metrics import (
    classification_report, confusion_matrix,
    accuracy_score, precision_score, recall_score, f1_score
)

app = Flask(__name__)

BASE_DIR  = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "modelos")

def cargar_modelo(nombre):
    return joblib.load(os.path.join(MODEL_DIR, nombre))

modelos = {
    "logistica": {
        "modelo": cargar_modelo("modelo_logistica.pkl"),
        "scaler": cargar_modelo("scaler_logistica.pkl"),
        "nombre": "Regresión Logística",
    },
    "red_neuronal": {
        "modelo": cargar_modelo("modelo_red_neuronal.pkl"),
        "scaler": cargar_modelo("scaler_red_neuronal.pkl"),
        "nombre": "Red Neuronal",
    },
}

# Orden exacto de las 24 columnas del german.data-numeric
# Mapeado correctamente según la documentación UCI StatLog German Credit
ATRIBUTOS = [
    "estado_cuenta_corriente",  # V1:  1=<0DM  2=0-200DM  3=>200DM  4=sin cuenta
    "duracion_meses",           # V2:  entero real (4-72)
    "historial_crediticio",     # V3:  0-4 ordinal
    "monto_dm",                 # V4:  monto en DM/100 (2-184) valor real
    "ahorros",                  # V5:  1-5 (1=<100DM … 5=desconocido)
    "empleo_actual",            # V6:  1-5 (1=desempleado … 5=>=7 años)
    "tasa_cuota",               # V7:  1-4 (% del ingreso)
    "estado_civil_sexo",        # V8:  1-4
    "otros_deudores",           # V9:  1=ninguno  2=co-sol  3=garante
    "edad",                     # V10: entero real (19-75)
    "residencia_actual",        # V11: 1-3 años en residencia
    "propiedad",                # V12: 1-4
    "genero_estado_civil",      # V13: 1=hombre div/sep  2=mujer/hombre cas
    "otros_planes_cuotas",      # V14: 1=banco  2=tiendas/ninguno
    "vivienda",                 # V15: 1=arriendo gratuito  2=propia/alquiler
    "creditos_existentes",      # V16: 0=1 crédito  1=2 o más
    "trabajo",                  # V17: 0=no calificado  1=calificado
    "personas_a_cargo",         # V18: 0=3 o más  1=0-2
    "telefono",                 # V19: 0=no  1=sí
    "trabajador_extranjero",    # V20: 0=sí  1=no
    "attr21",                   # V21-V24: atributos binarios adicionales
    "attr22",
    "attr23",
    "attr24",
]

# ── Helper: genera imagen de la matriz de confusión en base64 ─────────────────
def generar_cm_imagen(cm, nombre_modelo):
    etiquetas = ["Confiable", "Riesgoso"]

    fig, ax = plt.subplots(figsize=(6, 5))
    fig.patch.set_facecolor("#0f172a")
    ax.set_facecolor("#0f172a")

    sns.heatmap(
        cm,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=etiquetas,
        yticklabels=etiquetas,
        linewidths=2,
        linecolor="#0f172a",
        annot_kws={"size": 22, "weight": "bold", "color": "white"},
        ax=ax,
        cbar_kws={"shrink": 0.8},
    )

    cbar = ax.collections[0].colorbar
    cbar.ax.yaxis.set_tick_params(color="white")
    plt.setp(cbar.ax.yaxis.get_ticklabels(), color="white", fontsize=9)
    cbar.outline.set_edgecolor("#1e3a5f")

    ax.set_title(
        f"Matriz de Confusión\n{nombre_modelo}",
        color="white", fontsize=13, fontweight="bold", pad=14
    )
    ax.set_xlabel("Etiqueta Predicha", color="#94a3b8", fontsize=11, labelpad=10)
    ax.set_ylabel("Etiqueta Real",     color="#94a3b8", fontsize=11, labelpad=10)
    ax.tick_params(colors="white", labelsize=11)
    for spine in ax.spines.values():
        spine.set_edgecolor("#1e3a5f")

    plt.tight_layout()

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=140, bbox_inches="tight",
                facecolor=fig.get_facecolor())
    buf.seek(0)
    img_b64 = base64.b64encode(buf.read()).decode("utf-8")
    plt.close(fig)
    return img_b64


@app.route("/")
def index():
    return render_template("index.html")

# ── Predicción Individual ─────────────────────────────────────────────────────
@app.route("/predecir", methods=["POST"])
def predecir():
    data        = request.get_json(force=True)
    tipo_modelo = data.get("modelo", "logistica")

    if tipo_modelo not in modelos:
        return jsonify({"error": "Modelo no reconocido"}), 400

    try:
        valores = [float(data.get(attr, 0)) for attr in ATRIBUTOS]
    except (TypeError, ValueError) as e:
        return jsonify({"error": f"Valor inválido: {e}"}), 400

    X        = np.array(valores).reshape(1, -1)
    scaler   = modelos[tipo_modelo]["scaler"]
    modelo   = modelos[tipo_modelo]["modelo"]
    X_scaled = scaler.transform(X)
    pred     = modelo.predict(X_scaled)[0]

    # Modelos entrenados con 0=Bueno (Confiable), 1=Malo (Riesgoso)
    if int(pred) == 0:
        resultado = "Crédito Confiable"
        clase     = "confiable"
    else:
        resultado = "Crédito Riesgoso"
        clase     = "riesgoso"

    prob = None
    if hasattr(modelo, "predict_proba"):
        proba  = modelo.predict_proba(X_scaled)[0]
        clases = list(modelo.classes_)
        idx    = clases.index(int(pred))
        prob   = round(float(proba[idx]) * 100, 2)

    return jsonify({
        "resultado":    resultado,
        "clase":        clase,
        "probabilidad": prob,
        "modelo_usado": modelos[tipo_modelo]["nombre"],
    })

# ── Predicción por Lotes ──────────────────────────────────────────────────────
@app.route("/predecir-lote", methods=["POST"])
def predecir_lote():
    try:
        tipo_modelo = request.form.get("modelo", "logistica")

        if tipo_modelo not in modelos:
            return jsonify({"error": "Modelo no reconocido"}), 400

        if "archivo" not in request.files:
            return jsonify({"error": "No se envió ningún archivo"}), 400

        archivo = request.files["archivo"]
        df = pd.read_csv(archivo, sep=r'\s+|,|;', engine='python', header=None)

        if df.shape[1] == 25:
            X               = df.iloc[:, :24].values
            y_true          = df.iloc[:, 24].values.astype(int) - 1  # 1→0, 2→1
            tiene_etiquetas = True
        elif df.shape[1] == 24:
            X               = df.iloc[:, :24].values
            tiene_etiquetas = False
        else:
            return jsonify({"error": f"El CSV debe tener 24 o 25 columnas. Encontradas: {df.shape[1]}"}), 400

        scaler   = modelos[tipo_modelo]["scaler"]
        modelo   = modelos[tipo_modelo]["modelo"]
        X_scaled = scaler.transform(X)
        y_pred   = modelo.predict(X_scaled)

        predicciones = ["Confiable" if p == 0 else "Riesgoso" for p in y_pred]
        total        = len(y_pred)
        confiables   = int(np.sum(y_pred == 0))
        riesgosos    = int(np.sum(y_pred == 1))

        resultado = {
            "modelo_usado":   modelos[tipo_modelo]["nombre"],
            "total":          total,
            "confiables":     confiables,
            "riesgosos":      riesgosos,
            "predicciones":   predicciones[:50],
            "tiene_metricas": False,
        }

        if tiene_etiquetas:
            LABELS  = [0, 1]
            cm      = confusion_matrix(y_true, y_pred, labels=LABELS)
            cm_img  = generar_cm_imagen(cm, modelos[tipo_modelo]["nombre"])

            resultado["tiene_metricas"]   = True
            resultado["cm_imagen"]        = cm_img
            resultado["confusion_matrix"] = cm.tolist()
            resultado["accuracy"]         = round(accuracy_score(y_true, y_pred) * 100, 2)
            resultado["precision"]        = round(precision_score(y_true, y_pred, labels=LABELS, average="weighted", zero_division=0) * 100, 2)
            resultado["recall"]           = round(recall_score(y_true, y_pred,    labels=LABELS, average="weighted", zero_division=0) * 100, 2)
            resultado["f1"]               = round(f1_score(y_true, y_pred,        labels=LABELS, average="weighted", zero_division=0) * 100, 2)
            resultado["reporte"]          = classification_report(
                y_true, y_pred,
                labels=LABELS,
                target_names=["Confiable (0)", "Riesgoso (1)"],
                zero_division=0
            )

        return jsonify(resultado)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
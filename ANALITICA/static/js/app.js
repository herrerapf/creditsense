/* ═══════════════════════════════════════════════
   CreditSense · app.js
═══════════════════════════════════════════════ */

// Valores por defecto seguros = mediana de cada columna en german.data-numeric
// Si el usuario deja un campo vacío, se usa este valor en vez de 0
// (0 está fuera del rango del dataset y distorsiona la predicción)
const DEFAULTS = {
  estado_cuenta_corriente: 2,
  duracion_meses:          18,
  historial_crediticio:    2,
  monto_dm:                23,
  ahorros:                 1,
  empleo_actual:           3,
  tasa_cuota:              3,
  estado_civil_sexo:       3,
  otros_deudores:          2,
  edad:                    33,
  residencia_actual:       3,
  propiedad:               1,
  genero_estado_civil:     1,
  otros_planes_cuotas:     1,
  vivienda:                1,
  creditos_existentes:     0,
  trabajo:                 0,
  personas_a_cargo:        1,
  telefono:                0,
  trabajador_extranjero:   0,
  attr21:                  1,
  attr22:                  0,
  attr23:                  0,
  attr24:                  1,
};

// Orden exacto de las 24 columnas — debe coincidir con ATRIBUTOS en app.py
const KEYS = [
  'estado_cuenta_corriente', 'duracion_meses', 'historial_crediticio',
  'monto_dm', 'ahorros', 'empleo_actual', 'tasa_cuota',
  'estado_civil_sexo', 'otros_deudores', 'edad',
  'residencia_actual', 'propiedad', 'genero_estado_civil',
  'otros_planes_cuotas', 'vivienda', 'creditos_existentes',
  'trabajo', 'personas_a_cargo', 'telefono', 'trabajador_extranjero',
  'attr21', 'attr22', 'attr23', 'attr24',
];

// ── TABS ──────────────────────────────────────────────────────────────────────
document.querySelectorAll('[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('tab-individual').style.display = tab === 'individual' ? 'block' : 'none';
    document.getElementById('tab-lote').style.display       = tab === 'lote'       ? 'block' : 'none';
    document.getElementById('topbar-title').textContent     = tab === 'individual' ? 'Evaluación Individual' : 'Análisis por Lotes';
    document.getElementById('topbar-sub').textContent       = tab === 'individual'
      ? 'Complete los datos del solicitante para obtener la predicción'
      : 'Cargue un archivo CSV para procesar múltiples solicitudes a la vez';
  });
});

// ── Selección visual de modelo (individual) ───────────────────────────────────
document.querySelectorAll('input[name="modelo"]').forEach(r => {
  r.addEventListener('change', () => {
    document.querySelectorAll('#tab-individual .model-card').forEach(l => l.classList.remove('selected'));
    r.closest('.model-card').classList.add('selected');
    r.closest('.model-card').querySelector('.model-card-check i').className = 'bi bi-check-circle-fill';
    document.querySelectorAll('#tab-individual .model-card:not(.selected) .model-card-check i')
      .forEach(i => i.className = 'bi bi-circle');
  });
});

// ── Selección visual de modelo (lotes) ────────────────────────────────────────
document.querySelectorAll('input[name="modelo_lote"]').forEach(r => {
  r.addEventListener('change', () => {
    document.querySelectorAll('#tab-lote .model-card').forEach(l => l.classList.remove('selected'));
    r.closest('.model-card').classList.add('selected');
    r.closest('.model-card').querySelector('.model-card-check i').className = 'bi bi-check-circle-fill';
    document.querySelectorAll('#tab-lote .model-card:not(.selected) .model-card-check i')
      .forEach(i => i.className = 'bi bi-circle');
  });
});

// ── Drag & Drop para CSV ──────────────────────────────────────────────────────
const uploadArea = document.getElementById('uploadArea');
const csvInput   = document.getElementById('csvInput');

uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
uploadArea.addEventListener('drop', e => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  csvInput.files = e.dataTransfer.files;
  document.getElementById('fileName').textContent = '📄 ' + e.dataTransfer.files[0].name;
});
csvInput.addEventListener('change', () => {
  if (csvInput.files[0])
    document.getElementById('fileName').textContent = '📄 ' + csvInput.files[0].name;
});

// ── PREDICCIÓN INDIVIDUAL ─────────────────────────────────────────────────────
document.getElementById('creditForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  const btn = document.getElementById('btnPredecir');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Analizando…';

  const formData = new FormData(this);
  const payload  = { modelo: formData.get('modelo') };

  // Si el campo está vacío o inválido, usar la mediana del dataset como fallback
  KEYS.forEach(k => {
    const val = formData.get(k);
    payload[k] = (val !== null && val !== '' && !isNaN(parseFloat(val)))
      ? parseFloat(val)
      : DEFAULTS[k];
  });

  try {
    const res  = await fetch('/predecir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const panel = document.getElementById('resultado-individual');
    const card  = document.getElementById('result-card');

    card.className = 'result-card ' + data.clase;

    const wrap = document.getElementById('result-icon-wrap');
    wrap.className = 'result-icon-wrap ' + data.clase;
    document.getElementById('result-icon').textContent   = data.clase === 'confiable' ? '✅' : '🚫';
    document.getElementById('result-title').textContent  = data.resultado;
    document.getElementById('result-modelo').textContent = 'Modelo utilizado: ' + data.modelo_usado;

    if (data.probabilidad !== null && data.probabilidad !== undefined) {
      document.getElementById('prob-section').style.display = 'block';
      document.getElementById('result-prob').textContent    = data.probabilidad + '%';
      const bar = document.getElementById('prob-bar');
      bar.className = 'prob-bar ' + data.clase;
      setTimeout(() => { bar.style.width = data.probabilidad + '%'; }, 50);
    } else {
      document.getElementById('prob-section').style.display = 'none';
    }

    panel.style.display = 'block';
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-shield-check me-2"></i>Evaluar Solicitud de Crédito';
  }
});

// ── PREDICCIÓN POR LOTES ──────────────────────────────────────────────────────
document.getElementById('btnLote').addEventListener('click', async function () {
  if (!csvInput.files[0]) { alert('Por favor selecciona un archivo CSV primero.'); return; }

  this.disabled = true;
  this.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Procesando lote…';

  const formData = new FormData();
  formData.append('archivo', csvInput.files[0]);
  formData.append('modelo', document.querySelector('input[name="modelo_lote"]:checked').value);

  try {
    const res  = await fetch('/predecir-lote', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    renderResultadoLote(data);
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    this.disabled = false;
    this.innerHTML = '<i class="bi bi-play-circle me-2"></i>Procesar Lote Completo';
  }
});

// ── RENDER RESULTADO LOTE ─────────────────────────────────────────────────────
function renderResultadoLote(data) {
  const pct_conf = ((data.confiables / data.total) * 100).toFixed(1);
  const pct_ries = ((data.riesgosos  / data.total) * 100).toFixed(1);

  let seccionMetricas = '';

  if (data.tiene_metricas) {
    const cm = data.confusion_matrix;
    const tn = cm[0][0], fp = cm[0][1];
    const fn = cm[1][0], tp = cm[1][1];
    const correctos   = tn + tp;
    const incorrectos = fn + fp;

    // Matriz de confusión visual en HTML — limpia, sin imagen PNG
    const cmHTML = `
      <div class="cm-grid">
        <div class="cm-cell cm-header-empty"></div>
        <div class="cm-cell cm-col-header"><i class="bi bi-check-circle me-1"></i>Predicho: Confiable</div>
        <div class="cm-cell cm-col-header"><i class="bi bi-x-circle me-1"></i>Predicho: Riesgoso</div>

        <div class="cm-cell cm-row-header">Real: Confiable</div>
        <div class="cm-cell cm-value cm-tn">
          <span class="cm-number">${tn}</span>
          <span class="cm-sublabel">Verdadero Negativo ✓</span>
        </div>
        <div class="cm-cell cm-value cm-fp">
          <span class="cm-number">${fp}</span>
          <span class="cm-sublabel">Falso Positivo ✗</span>
        </div>

        <div class="cm-cell cm-row-header">Real: Riesgoso</div>
        <div class="cm-cell cm-value cm-fn">
          <span class="cm-number">${fn}</span>
          <span class="cm-sublabel">Falso Negativo ⚠</span>
        </div>
        <div class="cm-cell cm-value cm-tp">
          <span class="cm-number">${tp}</span>
          <span class="cm-sublabel">Verdadero Positivo ✓</span>
        </div>
      </div>`;

    seccionMetricas = `
      <div class="section-card">
        <div class="section-header">
          <div class="section-icon indigo"><i class="bi bi-speedometer2"></i></div>
          <div>
            <div class="section-label">Métricas de Desempeño</div>
            <div class="section-desc">Evaluación estadística sobre los ${data.total} registros analizados</div>
          </div>
        </div>
        <div class="row g-3 mt-2">
          ${chipMetrica('bi-bullseye',     'var(--blue)',  data.accuracy  + '%', 'Exactitud',    'Proporción de predicciones correctas sobre el total')}
          ${chipMetrica('bi-check-circle', '#059669',      data.precision + '%', 'Precisión',    'De los clasificados como riesgosos, cuántos realmente lo eran')}
          ${chipMetrica('bi-radar',        '#d97706',      data.recall    + '%', 'Sensibilidad', 'Porcentaje de créditos riesgosos detectados correctamente')}
          ${chipMetrica('bi-stars',        '#7c3aed',      data.f1        + '%', 'F1-Score',     'Balance entre Precisión y Sensibilidad')}
        </div>
        <div class="info-banner mt-3">
          <i class="bi bi-info-circle me-1"></i>
          El modelo acertó en <strong>${correctos}</strong> de ${data.total} solicitudes.
          Cometió <strong>${incorrectos}</strong> errores — de los cuales
          <strong>${fn}</strong> son créditos riesgosos aprobados por error (el error más crítico en banca).
        </div>
      </div>

      <div class="section-card">
        <div class="section-header">
          <div class="section-icon teal"><i class="bi bi-grid-3x3"></i></div>
          <div>
            <div class="section-label">Matriz de Confusión</div>
            <div class="section-desc">Distribución de aciertos y errores por clase</div>
          </div>
        </div>
        <div class="row g-4 align-items-start mt-1">
          <div class="col-lg-7">
            ${cmHTML}
          </div>
          <div class="col-lg-5">
            <div class="cm-legend">
              <div class="cm-legend-item cm-legend-correct">
                <div class="cm-dot correct"></div>
                <div>
                  <strong>Correctos — ${correctos} registros</strong>
                  <p>${tn} confiables aprobados · ${tp} riesgosos rechazados</p>
                </div>
              </div>
              <div class="cm-legend-item cm-legend-wrong">
                <div class="cm-dot wrong"></div>
                <div>
                  <strong>Incorrectos — ${incorrectos} registros</strong>
                  <p>${fp} confiables rechazados por error · ${fn} riesgosos aprobados por error</p>
                </div>
              </div>
              <div class="cm-legend-item cm-legend-warn">
                <div class="cm-dot warn"></div>
                <div>
                  <strong>⚠ Riesgosos no detectados: ${fn}</strong>
                  <p>Créditos malos clasificados como confiables — el error de mayor impacto financiero.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;

  } else {
    seccionMetricas = `
      <div class="section-card">
        <div class="section-header">
          <div class="section-icon gray"><i class="bi bi-info-circle"></i></div>
          <div>
            <div class="section-label">Sin métricas disponibles</div>
            <div class="section-desc">El archivo no incluye etiquetas reales</div>
          </div>
        </div>
        <p class="text-muted mt-3" style="font-size:13px">
          Tu CSV tiene solo 24 columnas. Para ver métricas y matriz de confusión, sube
          <strong>german.data-numeric.csv</strong> (25 columnas con columna Target).
        </p>
      </div>`;
  }

  const html = `
    <div class="section-card">
      <div class="section-header">
        <div class="section-icon blue"><i class="bi bi-clipboard-data"></i></div>
        <div>
          <div class="section-label">Resumen del Lote · ${data.modelo_usado}</div>
          <div class="section-desc">${data.total} solicitudes procesadas</div>
        </div>
      </div>
      <div class="row g-3 mt-2">
        <div class="col-md-4">
          ${chipResumen('bi-stack',             'var(--blue)', data.total,      'Total Procesadas',    null,      null)}
        </div>
        <div class="col-md-4">
          ${chipResumen('bi-patch-check',       '#059669',     data.confiables, 'Créditos Confiables', pct_conf, '#059669')}
        </div>
        <div class="col-md-4">
          ${chipResumen('bi-patch-exclamation', 'var(--red)',   data.riesgosos,  'Créditos Riesgosos',  pct_ries, 'var(--red)')}
        </div>
      </div>
    </div>
    ${seccionMetricas}`;

  const box = document.getElementById('resultado-lote');
  box.innerHTML = html;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Helpers HTML ──────────────────────────────────────────────────────────────
function chipMetrica(icono, color, valor, nombre, desc) {
  return `
    <div class="col-md-3 col-sm-6">
      <div class="metric-chip">
        <i class="bi ${icono} metric-chip-icon" style="color:${color}"></i>
        <div class="metric-chip-val" style="color:${color}">${valor}</div>
        <div class="metric-chip-name">${nombre}</div>
        <div class="metric-chip-desc">${desc}</div>
      </div>
    </div>`;
}

function chipResumen(icono, color, valor, nombre, pct, barColor) {
  const barra = pct ? `
    <div class="resumen-bar-wrap">
      <div class="resumen-bar" style="width:${pct}%;background:${barColor}"></div>
    </div>
    <div class="metric-pct">${pct}% del total</div>` : '';
  return `
    <div class="metric-chip">
      <i class="bi ${icono} metric-chip-icon" style="color:${color}"></i>
      <div class="metric-chip-val" style="color:${color}">${valor}</div>
      <div class="metric-chip-name">${nombre}</div>
      ${barra}
    </div>`;
}
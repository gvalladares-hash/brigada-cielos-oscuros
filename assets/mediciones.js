/* ============================================================
   Registro de mediciones de brillo del cielo (SQM)
   Guarda en el navegador (localStorage) y calcula los KPI.
   Sin servidor y sin dependencias: funciona sin internet.
   ============================================================ */
(function () {
  "use strict";

  var CLAVE = "brigada_sqm_v1";
  var memoria = [];
  var usandoMemoria = false;

  function cargar() {
    try {
      var txt = localStorage.getItem(CLAVE);
      return txt ? JSON.parse(txt) : [];
    } catch (e) {
      usandoMemoria = true;
      return memoria;
    }
  }

  function guardarTodo(lista) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(lista));
    } catch (e) {
      usandoMemoria = true;
      memoria = lista;
    }
  }

  var datos = cargar();

  // ---------------------------------------------------------------- utilidades
  var $ = function (id) { return document.getElementById(id); };
  var val = function (id) { var e = $(id); return e ? e.value.trim() : ""; };
  var num = function (id) {
    var v = parseFloat(String(val(id)).replace(",", "."));
    return isNaN(v) ? null : v;
  };

  function bortle(sqm) {
    if (sqm === null || isNaN(sqm)) return "—";
    if (sqm >= 21.76) return "1";
    if (sqm >= 21.6) return "2";
    if (sqm >= 21.3) return "3";
    if (sqm >= 20.8) return "4";
    if (sqm >= 20.3) return "4–5";
    if (sqm >= 19.25) return "5";
    if (sqm >= 18.5) return "6";
    if (sqm >= 18.0) return "7";
    return "8–9";
  }

  function estadistica(vals) {
    if (!vals.length) return { n: 0, media: null, sd: null };
    var suma = vals.reduce(function (a, b) { return a + b; }, 0);
    var media = suma / vals.length;
    if (vals.length < 2) return { n: vals.length, media: media, sd: 0 };
    var varianza = vals.reduce(function (a, b) { return a + Math.pow(b - media, 2); }, 0) / (vals.length - 1);
    return { n: vals.length, media: media, sd: Math.sqrt(varianza) };
  }

  function f2(x) { return x === null || isNaN(x) ? "—" : x.toFixed(2); }
  function fechaCorta(iso) {
    var p = String(iso).split("-");
    return p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : iso;
  }

  function avisar(texto) {
    var t = $("toast");
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove("visible"); }, 2600);
  }

  // ---------------------------------------------------------------- formulario
  function lecturas() {
    var salida = [];
    document.querySelectorAll("input.lec").forEach(function (inp) {
      var v = parseFloat(String(inp.value).replace(",", "."));
      if (!isNaN(v) && v > 5 && v < 30) salida.push({ dir: inp.dataset.dir, valor: v });
    });
    return salida;
  }

  function evaluar() {
    var ls = lecturas();
    var vals = ls.map(function (l) { return l.valor; });
    var est = estadistica(vals);
    var luna = num("f-luna");
    var nub = parseInt(val("f-nubosidad"), 10);
    var crep = $("f-crepusculo").checked;
    var motivos = [];
    if (luna !== null && luna > 15) motivos.push("Luna sobre 15 %");
    if (!isNaN(nub) && nub > 2) motivos.push("nubosidad sobre 2/8");
    if (!crep) motivos.push("crepúsculo astronómico sin terminar");

    $("r-n").textContent = est.n;
    $("r-prom").textContent = f2(est.media);
    $("r-sd").textContent = est.sd === null ? "—" : est.sd.toFixed(3);
    $("r-bortle").textContent = bortle(est.media);
    $("r-estado").textContent = motivos.length ? "Con reservas" : (est.n >= 4 ? "Comparable" : "Faltan lecturas");
    $("r-estado").className = motivos.length || est.n < 4 ? "estado estado--ojo" : "estado estado--ok";

    return { lecturas: ls, est: est, motivos: motivos };
  }

  function limpiarFormulario(conservarContexto) {
    var contexto = { fecha: val("f-fecha"), punto: val("f-punto"), lugar: val("f-lugar") };
    document.querySelectorAll("input.lec").forEach(function (i) { i.value = ""; });
    ["f-hora", "f-hora-fin", "f-luna", "f-luna-alt", "f-temp-equipo", "f-temp-aire",
     "f-humedad", "f-serie", "f-coords", "f-resplandor-dir", "f-observadores", "f-validador", "f-notas"]
      .forEach(function (id) { if ($(id)) $(id).value = ""; });
    $("f-nubosidad").value = "0";
    $("f-transparencia").value = "buena";
    $("f-vialactea").value = "no";
    $("f-m31").value = "no";
    $("f-resplandor").value = "ninguno";
    $("f-viento").value = "calma";
    $("f-crepusculo").checked = false;
    $("f-equilibrio").checked = false;
    if (conservarContexto) {
      $("f-fecha").value = contexto.fecha;
      $("f-punto").value = contexto.punto;
      $("f-lugar").value = contexto.lugar;
    }
    evaluar();
  }

  function leerFormulario() {
    var ev = evaluar();
    var luna = num("f-luna");
    var nub = parseInt(val("f-nubosidad"), 10);
    var punto = val("f-punto") === "otro" ? (val("f-lugar") || "Otro") : val("f-punto");
    return {
      id: "m" + Date.now(),
      fecha: val("f-fecha"),
      hora: val("f-hora"),
      horaFin: val("f-hora-fin"),
      punto: punto,
      coordenadas: val("f-coords"),
      instrumento: val("f-instrumento"),
      serie: val("f-serie"),
      temperaturaEquipo: num("f-temp-equipo"),
      equilibrio: $("f-equilibrio").checked,
      modo: val("f-modo"),
      luna: luna,
      lunaAltura: num("f-luna-alt"),
      crepusculo: $("f-crepusculo").checked,
      nubosidad: isNaN(nub) ? null : nub,
      transparencia: val("f-transparencia"),
      viaLactea: val("f-vialactea"),
      m31: val("f-m31"),
      resplandor: val("f-resplandor"),
      resplandorDir: val("f-resplandor-dir"),
      temperaturaAire: num("f-temp-aire"),
      humedad: num("f-humedad"),
      viento: val("f-viento"),
      lecturas: ev.lecturas,
      n: ev.est.n,
      promedio: ev.est.media,
      sd: ev.est.sd,
      bortle: bortle(ev.est.media),
      motivos: ev.motivos,
      valida: ev.motivos.length === 0 && ev.est.n >= 4,
      observadores: val("f-observadores"),
      validador: val("f-validador"),
      notas: val("f-notas"),
      creado: new Date().toISOString()
    };
  }

  function validar(r) {
    if (!r.fecha) return "Falta la fecha.";
    if (!r.hora) return "Falta la hora de la medición.";
    if (!r.punto || r.punto === "otro") return "Indica el punto de medición.";
    if (r.n < 4) return "Registra al menos cuatro lecturas válidas (21 a 22 mag/arcsec² en un cielo oscuro).";
    return null;
  }

  // ---------------------------------------------------------------- gráficos
  function barras(puntos) {
    var claves = Object.keys(puntos).sort(function (a, b) { return puntos[b].media - puntos[a].media; });
    if (!claves.length) return '<p class="tenue">Aún no hay mediciones para graficar.</p>';
    var min = 17, max = 22;
    var W = 320, x0 = 104, ancho_max = W - x0 - 44, alto_fila = 30;
    var alto = 12 + claves.length * alto_fila;
    var filas = claves.map(function (k, idx) {
      var d = puntos[k];
      var y = 12 + idx * alto_fila;
      var w = Math.max(3, Math.min(ancho_max, ((d.media - min) / (max - min)) * ancho_max));
      var color = d.valida ? "#ffbf00" : "#7f8bb0";
      var nombre = k.length > 22 ? k.slice(0, 21) + "…" : k;
      return '<g>' +
        '<text x="0" y="' + (y + 8) + '" fill="#c9cfe3" font-size="9.5" font-family="sans-serif">' + nombre + "</text>" +
        '<rect x="' + x0 + '" y="' + y + '" width="' + w.toFixed(1) + '" height="11" rx="5.5" fill="' + color + '" opacity="0.85"></rect>' +
        '<text x="' + (x0 + w + 6) + '" y="' + (y + 9) + '" fill="#a8b0cc" font-size="9.5" font-family="sans-serif">' +
        d.media.toFixed(2) + "</text></g>";
    }).join("");
    return '<svg viewBox="0 0 ' + W + " " + alto + '" role="img" aria-label="Promedio por punto de medición">' +
      '<line x1="' + x0 + '" y1="4" x2="' + x0 + '" y2="' + (alto - 6) + '" stroke="rgba(255,255,255,.12)"></line>' +
      '<text x="' + (W - 2) + '" y="' + (alto - 1) + '" fill="#6f7899" font-size="8" text-anchor="end" font-family="sans-serif">mag/arcsec²</text>' +
      filas + "</svg>";
  }

  function serie(registros) {
    var porFecha = {};
    registros.filter(function (r) { return r.valida; }).forEach(function (r) {
      if (!porFecha[r.fecha]) porFecha[r.fecha] = [];
      porFecha[r.fecha].push(r.promedio);
    });
    var fechas = Object.keys(porFecha).sort();
    if (fechas.length < 2) return '<p class="tenue">La serie aparecerá cuando haya al menos dos campañas comparables.</p>';
    fechas = fechas.slice(-12);
    var valores = fechas.map(function (f) {
      return porFecha[f].reduce(function (a, b) { return a + b; }, 0) / porFecha[f].length;
    });
    var min = Math.min.apply(null, valores) - 0.15;
    var max = Math.max.apply(null, valores) + 0.15;
    var W = 320, H = 150, x0 = 30, x1 = W - 14, y0 = 20, y1 = H - 30;
    var puntos = fechas.map(function (f, i) {
      var x = fechas.length === 1 ? (x0 + x1) / 2 : x0 + (i * (x1 - x0)) / (fechas.length - 1);
      var y = y0 + (1 - (valores[i] - min) / (max - min)) * (y1 - y0);
      return { x: x, y: y, v: valores[i], f: f };
    });
    var linea = puntos.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var marcas = puntos.map(function (p) {
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.8" fill="#ffbf00"></circle>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 8).toFixed(1) + '" fill="#e6e9f5" font-size="9" text-anchor="middle" font-family="sans-serif">' + p.v.toFixed(2) + "</text>";
    }).join("");
    var etiquetas = puntos.map(function (p, i) {
      if (puntos.length > 6 && i % 2) return "";
      return '<text x="' + p.x.toFixed(1) + '" y="' + (H - 8) + '" fill="#a8b0cc" font-size="9" text-anchor="middle" font-family="sans-serif">' + fechaCorta(p.f).slice(0, 5) + "</text>";
    }).join("");
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Evolución del brillo del cielo por campaña">' +
      '<line x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '" stroke="rgba(255,255,255,.15)"></line>' +
      '<polyline points="' + linea + '" fill="none" stroke="#ffbf00" stroke-width="1.6" opacity="0.9"></polyline>' +
      marcas + etiquetas + "</svg>";
  }

  // ---------------------------------------------------------------- render
  function render() {
    var filtro = val("filtro-punto");
    var lista = datos.slice().sort(function (a, b) {
      return (b.fecha + " " + (b.hora || "")).localeCompare(a.fecha + " " + (a.hora || ""));
    });
    var vistos = filtro ? lista.filter(function (r) { return r.punto === filtro; }) : lista;

    var prom = vistos.filter(function (r) { return r.valida !== false; }).map(function (r) { return r.promedio; });
    var media = prom.length ? prom.reduce(function (a, b) { return a + b; }, 0) / prom.length : null;
    var porPunto = {};
    vistos.forEach(function (r) {
      if (!porPunto[r.punto]) porPunto[r.punto] = { suma: 0, n: 0, valida: false };
      porPunto[r.punto].suma += r.promedio;
      porPunto[r.punto].n += 1;
      porPunto[r.punto].valida = porPunto[r.punto].valida || r.valida;
    });
    Object.keys(porPunto).forEach(function (k) {
      porPunto[k].media = porPunto[k].suma / porPunto[k].n;
    });
    var mejor = null, peor = null;
    Object.keys(porPunto).forEach(function (k) {
      if (!mejor || porPunto[k].media > porPunto[mejor].media) mejor = k;
      if (!peor || porPunto[k].media < porPunto[peor].media) peor = k;
    });

    $("kpi-total").textContent = vistos.length;
    $("kpi-total-pie").textContent = vistos.length ? vistos[0].fecha ? "última " + fechaCorta(vistos[0].fecha) : "" : "";
    $("kpi-puntos").textContent = Object.keys(porPunto).length;
    $("kpi-prom").textContent = f2(media);
    $("kpi-mejor").textContent = mejor ? mejor : "—";
    $("kpi-mejor-pie").textContent = mejor ? porPunto[mejor].media.toFixed(2) + " mag/arcsec²" : "";
    var validas = vistos.filter(function (r) { return r.valida; }).length;
    $("kpi-validas").textContent = vistos.length ? Math.round((validas / vistos.length) * 100) + " %" : "—";

    $("graf-puntos").innerHTML = barras(porPunto);
    $("graf-serie").innerHTML = serie(vistos);

    var cuerpo = $("cuerpo-tabla");
    if (!vistos.length) {
      cuerpo.innerHTML = '<tr><td colspan="9" class="tenue">Todavía no hay mediciones guardadas. La primera campaña abre la serie.</td></tr>';
    } else {
      cuerpo.innerHTML = vistos.map(function (r) {
        var estado = r.valida
          ? '<span class="estado estado--ok">Comparable</span>'
          : '<span class="estado estado--ojo" title="' + (r.motivos || []).join("; ") + '">Con reservas</span>';
        return "<tr>" +
          "<td>" + fechaCorta(r.fecha) + "<br><small class='tenue'>" + (r.hora || "") + "</small></td>" +
          "<td>" + r.punto + "</td>" +
          "<td class='num'>" + f2(r.promedio) + "</td>" +
          "<td>" + (r.sd === null ? "—" : r.sd.toFixed(2)) + "</td>" +
          "<td>" + r.n + "</td>" +
          "<td>" + (r.luna === null ? "—" : r.luna + " %") + "</td>" +
          "<td>" + (r.nubosidad === null ? "—" : r.nubosidad + "/8") + "</td>" +
          "<td>Bortle " + r.bortle + "</td>" +
          "<td>" + estado + "</td>" +
          "<td><button type='button' data-borrar='" + r.id + "'>Eliminar</button></td>" +
          "</tr>";
      }).join("");
    }
    cuerpo.querySelectorAll("[data-borrar]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!confirm("¿Eliminar esta medición?")) return;
        datos = datos.filter(function (r) { return r.id !== b.dataset.borrar; });
        guardarTodo(datos);
        render();
        avisar("Medición eliminada");
      });
    });

    var sel = $("filtro-punto");
    var actual = sel.value;
    var puntos = Array.from(new Set(datos.map(function (r) { return r.punto; }))).sort();
    sel.innerHTML = '<option value="">Todos los puntos</option>' +
      puntos.map(function (p) { return '<option value="' + p + '">' + p + "</option>"; }).join("");
    sel.value = puntos.indexOf(actual) >= 0 ? actual : "";
  }

  // ---------------------------------------------------------------- exportar
  function csv() {
    var cab = ["Fecha", "Hora", "Punto", "Coordenadas", "Instrumento", "Serie", "Temp. equipo (°C)",
      "Equilibrio térmico", "Protocolo", "Luna (%)", "Luna altura (°)", "Crepúsculo terminado",
      "Nubosidad (octavos)", "Transparencia", "Vía Láctea", "M31", "Resplandor", "Dirección resplandor",
      "Temp. aire (°C)", "Humedad (%)", "Viento", "Lecturas", "N° lecturas", "Promedio (mag/arcsec²)",
      "Desviación estándar", "Bortle", "Comparable", "Observadores", "Validador", "Notas"];
    var filas = datos.map(function (r) {
      var lecturas = (r.lecturas || []).map(function (l) { return l.dir + ":" + l.valor.toFixed(2); }).join(" ");
      return [r.fecha, r.hora || "", r.punto, r.coordenadas || "", r.instrumento || "", r.serie || "",
        r.temperaturaEquipo === null ? "" : String(r.temperaturaEquipo).replace(".", ","),
        r.equilibrio ? "sí" : "no", r.modo || "", r.luna === null ? "" : String(r.luna).replace(".", ","),
        r.lunaAltura === null ? "" : String(r.lunaAltura).replace(".", ","),
        r.crepusculo ? "sí" : "no", r.nubosidad === null ? "" : r.nubosidad,
        r.transparencia || "", r.viaLactea || "", r.m31 || "", r.resplandor || "", r.resplandorDir || "",
        r.temperaturaAire === null ? "" : String(r.temperaturaAire).replace(".", ","),
        r.humedad === null ? "" : String(r.humedad).replace(".", ","), r.viento || "",
        lecturas, r.n, r.promedio === null ? "" : r.promedio.toFixed(2).replace(".", ","),
        r.sd === null ? "" : r.sd.toFixed(3).replace(".", ","), r.bortle, r.valida ? "sí" : "no",
        r.observadores || "", r.validador || "", (r.notas || "").replace(/[\n;]/g, " ")]
        .map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(";");
    });
    var contenido = "\ufeff" + cab.join(";") + "\n" + filas.join("\n");
    var blob = new Blob([contenido], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mediciones_sqm_brigada.csv";
    a.click();
    avisar("CSV descargado");
  }

  function respaldo() {
    var blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mediciones_sqm_respaldo.json";
    a.click();
    avisar("Respaldo descargado");
  }

  function importar(archivo) {
    var lector = new FileReader();
    lector.onload = function () {
      try {
        var nuevos = JSON.parse(lector.result);
        if (!Array.isArray(nuevos)) throw new Error("formato");
        var ids = new Set(datos.map(function (r) { return r.id; }));
        var sumados = 0;
        nuevos.forEach(function (r) { if (!ids.has(r.id)) { datos.push(r); sumados++; } });
        guardarTodo(datos);
        render();
        avisar(sumados + " mediciones importadas");
      } catch (e) {
        avisar("El archivo no es un respaldo válido");
      }
    };
    lector.readAsText(archivo);
  }

  // ---------------------------------------------------------------- eventos
  document.addEventListener("DOMContentLoaded", function () {
    var hoy = new Date();
    $("f-fecha").value = hoy.toISOString().slice(0, 10);
    $("f-hora").value = hoy.toTimeString().slice(0, 5);

    document.querySelectorAll("input.lec, #f-luna, #f-nubosidad, #f-crepusculo")
      .forEach(function (e) { e.addEventListener("input", evaluar); e.addEventListener("change", evaluar); });

    $("f-punto").addEventListener("change", function () {
      $("campo-lugar").hidden = this.value !== "otro";
    });

    $("btn-guardar").addEventListener("click", function () {
      var r = leerFormulario();
      var err = validar(r);
      var msg = $("msg-form");
      if (err) { msg.textContent = err; msg.className = "aviso-form"; return; }
      datos.push(r);
      guardarTodo(datos);
      msg.textContent = "Medición guardada: " + f2(r.promedio) + " mag/arcsec² · Bortle " + r.bortle +
        (r.valida ? "" : " (con reservas de protocolo)");
      msg.className = "aviso-form ok";
      limpiarFormulario(true);
      render();
      avisar("Medición guardada");
    });

    $("btn-limpiar").addEventListener("click", function () {
      limpiarFormulario(false);
      $("msg-form").textContent = "";
    });

    $("btn-csv").addEventListener("click", csv);
    $("btn-respaldo").addEventListener("click", respaldo);
    $("f-importar").addEventListener("change", function () {
      if (this.files.length) importar(this.files[0]);
      this.value = "";
    });

    $("filtro-punto").addEventListener("change", render);

    if (usandoMemoria) {
      $("aviso-almacenamiento").hidden = false;
    }

    evaluar();
    render();
  });
})();

(() => {
  "use strict";

  const REFERENCE_WIDTH = 1920;
  const REFERENCE_HEIGHT = 1080;
  const SNAP = 2;
  const FIELD_KEYS = ["username", "createdAt", "memberId", "level"];
  const LABELS = {
    avatar: "Photo utilisateur",
    qr: "QR code",
    signatureImage: "Signature",
    username: "Pseudo",
    createdAt: "Date d’inscription",
    memberId: "ID membre",
    level: "Niveau",
  };
  const $ = (selector, root = document) => root?.querySelector?.(selector) || null;
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const snap = (value) => Math.round(Number(value || 0) / SNAP) * SNAP;
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

  const root = $("#passportCalibrationAdmin");
  if (!root) return;

  const elements = {
    series: $("#passportCalibrationSeries"),
    duplicateSource: $("#passportCalibrationDuplicateSource"),
    duplicate: $("#passportCalibrationDuplicate"),
    reset: $("#passportCalibrationReset"),
    save: $("#passportCalibrationSave"),
    dirty: $("#passportCalibrationDirty"),
    status: $("#passportCalibrationStatus"),
    stage: $("#passportCalibrationStage"),
    template: $("#passportCalibrationTemplate"),
    qr: $("#passportCalibrationQr"),
    title: $("#passportCalibrationElementTitle"),
    x: $("#passportCalibrationX"),
    y: $("#passportCalibrationY"),
    width: $("#passportCalibrationWidth"),
    height: $("#passportCalibrationHeight"),
    fontRow: $("#passportCalibrationFontRow"),
    fontSize: $("#passportCalibrationFontSize"),
    shapeRow: $("#passportCalibrationShapeRow"),
    shape: $("#passportCalibrationShape"),
    radiusRow: $("#passportCalibrationRadiusRow"),
    radius: $("#passportCalibrationRadius"),
  };

  const state = {
    catalog: null,
    calibrations: {},
    seriesId: "classic",
    selected: "avatar",
    config: null,
    adminUsername: "",
    adminPassword: "",
    dirty: false,
    pointer: null,
  };

  function baseSeries(seriesId = state.seriesId) {
    return state.catalog?.series?.find(({ id }) => id === seriesId)
      || state.catalog?.series?.find(({ id }) => id === state.catalog?.defaultSeries)
      || state.catalog?.series?.[0];
  }

  function normalizedConfig(series) {
    const config = {
      avatar: clone(series.avatar),
      qr: clone(series.qr),
      signatureImage: clone(series.signatureImage),
      fields: clone(series.fields),
    };
    config.avatar.shape = config.avatar.shape === "rounded" ? "rounded" : config.avatar.shape === "rectangle" ? "rectangle" : "circle";
    config.avatar.radius = Number(config.avatar.radius || 30);
    config.qr.width = Number(config.qr.size);
    config.qr.height = Number(config.qr.size);
    FIELD_KEYS.forEach((key) => {
      const field = config.fields[key];
      field.width = Number(field.width || field.maxWidth);
      field.maxWidth = field.width;
      field.height = Number(field.height || Math.ceil(field.fontSize * 1.3));
    });
    return config;
  }

  function mergeCalibration(series, calibration) {
    const config = normalizedConfig(series);
    if (!calibration) return config;
    config.avatar = { ...config.avatar, ...calibration.avatar };
    config.qr = { ...config.qr, ...calibration.qr };
    config.qr.width = Number(config.qr.size || config.qr.width);
    config.qr.height = config.qr.width;
    config.signatureImage = { ...config.signatureImage, ...calibration.signatureImage };
    FIELD_KEYS.forEach((key) => {
      config.fields[key] = { ...config.fields[key], ...calibration.fields?.[key] };
      config.fields[key].width = Number(config.fields[key].width || config.fields[key].maxWidth);
      config.fields[key].maxWidth = config.fields[key].width;
    });
    return config;
  }

  function effectiveConfig(seriesId) {
    const series = baseSeries(seriesId);
    return mergeCalibration(series, state.calibrations[seriesId]);
  }

  function selectedBox() {
    if (FIELD_KEYS.includes(state.selected)) return state.config.fields[state.selected];
    if (state.selected === "qr") {
      return { ...state.config.qr, width: state.config.qr.size, height: state.config.qr.size };
    }
    return state.config[state.selected];
  }

  function writeBox(next) {
    if (FIELD_KEYS.includes(state.selected)) {
      const field = state.config.fields[state.selected];
      Object.assign(field, next);
      if (next.width !== undefined) field.maxWidth = next.width;
      return;
    }
    if (state.selected === "qr") {
      const size = Math.min(Number(next.width ?? next.size), Number(next.height ?? next.size));
      Object.assign(state.config.qr, next, { size, width: size, height: size });
      return;
    }
    Object.assign(state.config[state.selected], next);
  }

  function markDirty(message = "Modifications non enregistrées") {
    state.dirty = true;
    elements.dirty.textContent = message;
    elements.dirty.classList.add("is-dirty");
  }

  function markSaved(message = "Configuration enregistrée") {
    state.dirty = false;
    elements.dirty.textContent = message;
    elements.dirty.classList.remove("is-dirty");
  }

  function status(message = "", error = false) {
    elements.status.textContent = message;
    elements.status.classList.toggle("is-error", error);
  }

  function setLayerGeometry(layer, box, text = false) {
    const top = text ? box.y - box.fontSize : box.y;
    layer.style.left = `${box.x / REFERENCE_WIDTH * 100}%`;
    layer.style.top = `${top / REFERENCE_HEIGHT * 100}%`;
    layer.style.width = `${box.width / REFERENCE_WIDTH * 100}%`;
    layer.style.height = `${box.height / REFERENCE_HEIGHT * 100}%`;
  }

  function renderStage() {
    if (!state.config) return;
    const series = baseSeries();
    elements.template.src = series.templateUrl;
    const avatarLayer = $('[data-calibration-layer="avatar"]', elements.stage);
    setLayerGeometry(avatarLayer, state.config.avatar);
    const shape = state.config.avatar.shape;
    const avatarImage = $("img", avatarLayer);
    avatarLayer.style.overflow = "visible";
    avatarImage.style.clipPath = shape === "circle" ? "circle(closest-side at 50% 50%)" : "none";
    avatarImage.style.borderRadius = shape === "rounded" ? `${state.config.avatar.radius / REFERENCE_WIDTH * elements.stage.clientWidth}px` : "0";

    const qrLayer = $('[data-calibration-layer="qr"]', elements.stage);
    setLayerGeometry(qrLayer, { ...state.config.qr, width: state.config.qr.size, height: state.config.qr.size });
    setLayerGeometry($('[data-calibration-layer="signatureImage"]', elements.stage), state.config.signatureImage);

    const scale = elements.stage.clientWidth / REFERENCE_WIDTH;
    FIELD_KEYS.forEach((key) => {
      const field = state.config.fields[key];
      const layer = $(`[data-calibration-layer="${key}"]`, elements.stage);
      setLayerGeometry(layer, field, true);
      layer.style.fontSize = `${Math.max(5, field.fontSize * scale)}px`;
      layer.style.fontFamily = series.fontFamily || "Arial, sans-serif";
      layer.style.color = series.textColor || "#fff";
      layer.style.textShadow = `0 0 1px ${series.textStroke || "transparent"}`;
    });

    elements.stage.querySelectorAll("[data-calibration-layer]").forEach((layer) => {
      layer.classList.toggle("is-selected", layer.dataset.calibrationLayer === state.selected);
    });
  }

  function renderInspector() {
    const box = selectedBox();
    const text = FIELD_KEYS.includes(state.selected);
    const avatar = state.selected === "avatar";
    elements.title.textContent = LABELS[state.selected];
    elements.x.value = Math.round(box.x);
    elements.y.value = Math.round(box.y);
    elements.width.value = Math.round(box.width);
    elements.height.value = Math.round(box.height);
    elements.fontRow.hidden = !text;
    elements.shapeRow.hidden = !avatar;
    elements.radiusRow.hidden = !avatar || state.config.avatar.shape !== "rounded";
    if (text) elements.fontSize.value = Math.round(box.fontSize);
    if (avatar) {
      elements.shape.value = state.config.avatar.shape;
      elements.radius.value = Math.round(state.config.avatar.radius || 0);
    }
  }

  function render() {
    renderStage();
    renderInspector();
    root.querySelectorAll("[data-passport-calibration-element]").forEach((button) => {
      button.classList.toggle("is-selected", button.dataset.passportCalibrationElement === state.selected);
    });
  }

  function selectElement(key) {
    if (!LABELS[key]) return;
    state.selected = key;
    render();
  }

  function selectSeries(seriesId, preserveDirty = false) {
    if (!baseSeries(seriesId)) return;
    state.seriesId = seriesId;
    state.config = effectiveConfig(seriesId);
    elements.series.value = seriesId;
    if (!preserveDirty) markSaved(state.calibrations[seriesId] ? "Calibration chargée" : "Valeurs du catalogue");
    render();
  }

  function cleanForSave(config) {
    const output = clone(config);
    output.qr = { x: output.qr.x, y: output.qr.y, size: output.qr.size, width: output.qr.size, height: output.qr.size };
    FIELD_KEYS.forEach((key) => {
      output.fields[key].maxWidth = output.fields[key].width;
    });
    return output;
  }

  async function api(payload = null) {
    const options = payload ? {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username: state.adminUsername, password: state.adminPassword, ...payload }),
    } : { headers: { Accept: "application/json" }, cache: "no-store" };
    const response = await fetch("/api/passport-calibration", options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Calibration indisponible");
    return data;
  }

  async function save() {
    if (!state.adminUsername || !state.adminPassword) return status("Reconnecte-toi au panel admin avant d’enregistrer.", true);
    elements.save.disabled = true;
    status("Enregistrement en cours...");
    try {
      const data = await api({ seriesId: state.seriesId, calibration: cleanForSave(state.config) });
      state.calibrations = data.calibrations || state.calibrations;
      state.config = effectiveConfig(state.seriesId);
      markSaved();
      render();
      status(`Calibration ${baseSeries().label} enregistrée.`);
    } catch (error) {
      status(error.message, true);
    } finally {
      elements.save.disabled = false;
    }
  }

  async function reset() {
    if (!state.adminUsername || !state.adminPassword) return status("Reconnecte-toi au panel admin avant de réinitialiser.", true);
    elements.reset.disabled = true;
    status("Réinitialisation en cours...");
    try {
      const data = await api({ action: "reset", seriesId: state.seriesId });
      state.calibrations = data.calibrations || {};
      state.config = effectiveConfig(state.seriesId);
      markSaved("Valeurs du catalogue restaurées");
      render();
      status(`Calibration ${baseSeries().label} réinitialisée.`);
    } catch (error) {
      status(error.message, true);
    } finally {
      elements.reset.disabled = false;
    }
  }

  function duplicate() {
    const sourceId = elements.duplicateSource.value;
    if (!sourceId || sourceId === state.seriesId) return status("Choisis une autre série à dupliquer.", true);
    state.config = clone(effectiveConfig(sourceId));
    markDirty(`Calibration copiée depuis ${baseSeries(sourceId).label}`);
    render();
    status("La copie est prête. Enregistre pour l’appliquer à cette série.");
  }

  function updateFromInspector() {
    const current = selectedBox();
    const text = FIELD_KEYS.includes(state.selected);
    let width = Math.max(state.selected === "qr" ? 60 : 10, snap(elements.width.value));
    let height = Math.max(state.selected === "qr" ? 60 : 10, snap(elements.height.value));
    if (state.selected === "qr") width = height = Math.min(width, height);
    const fontSize = text ? clamp(Math.round(Number(elements.fontSize.value || current.fontSize)), 10, 180) : current.fontSize;
    const x = clamp(snap(elements.x.value), 0, REFERENCE_WIDTH - width);
    const minimumY = text ? fontSize : 0;
    const y = clamp(snap(elements.y.value), minimumY, text ? REFERENCE_HEIGHT : REFERENCE_HEIGHT - height);
    writeBox({ x, y, width, height, ...(text ? { fontSize } : {}) });
    markDirty();
    render();
  }

  function beginPointer(event) {
    const layer = event.target.closest("[data-calibration-layer]");
    if (!layer) return;
    event.preventDefault();
    selectElement(layer.dataset.calibrationLayer);
    const box = selectedBox();
    state.pointer = {
      id: event.pointerId,
      mode: event.target.closest("[data-calibration-resize]") ? "resize" : "move",
      startX: event.clientX,
      startY: event.clientY,
      box: clone(box),
    };
    elements.stage.setPointerCapture?.(event.pointerId);
  }

  function movePointer(event) {
    if (!state.pointer || event.pointerId !== state.pointer.id) return;
    const scale = REFERENCE_WIDTH / elements.stage.getBoundingClientRect().width;
    const dx = snap((event.clientX - state.pointer.startX) * scale);
    const dy = snap((event.clientY - state.pointer.startY) * scale);
    const start = state.pointer.box;
    const text = FIELD_KEYS.includes(state.selected);
    if (state.pointer.mode === "move") {
      const x = clamp(start.x + dx, 0, REFERENCE_WIDTH - start.width);
      const minimumY = text ? start.fontSize : 0;
      const maximumY = text ? REFERENCE_HEIGHT : REFERENCE_HEIGHT - start.height;
      writeBox({ x, y: clamp(start.y + dy, minimumY, maximumY) });
    } else if (state.selected === "qr") {
      const size = clamp(Math.max(start.width + dx, start.height + dy), 60, Math.min(REFERENCE_WIDTH - start.x, REFERENCE_HEIGHT - start.y));
      writeBox({ width: snap(size), height: snap(size) });
    } else if (!text) {
      writeBox({
        width: clamp(snap(start.width + dx), 40, REFERENCE_WIDTH - start.x),
        height: clamp(snap(start.height + dy), 30, REFERENCE_HEIGHT - start.y),
      });
    }
    markDirty();
    render();
  }

  function endPointer(event) {
    if (!state.pointer || event.pointerId !== state.pointer.id) return;
    elements.stage.releasePointerCapture?.(event.pointerId);
    state.pointer = null;
  }

  async function createQrPreview() {
    if (!window.ImmigreQRCode?.toDataURL) return;
    try {
      elements.qr.src = await window.ImmigreQRCode.toDataURL("https://immigreprod.pages.dev/social-app/?view=profile&userId=preview", { width: 420, margin: 1, errorCorrectionLevel: "M" });
    } catch {}
  }

  async function initialize() {
    try {
      const [catalogResponse, calibrationData] = await Promise.all([
        fetch("/assets/passport/passport-series.json", { cache: "no-store" }),
        api().catch(() => ({ calibrations: {} })),
      ]);
      if (!catalogResponse.ok) throw new Error("Catalogue des passeports indisponible");
      state.catalog = await catalogResponse.json();
      state.calibrations = calibrationData.calibrations || {};
      const options = state.catalog.series.map(({ id, label }) => `<option value="${id}">${label}</option>`).join("");
      elements.series.innerHTML = options;
      elements.duplicateSource.innerHTML = options;
      state.seriesId = state.catalog.defaultSeries || state.catalog.series[0].id;
      elements.duplicateSource.value = state.catalog.series.find(({ id }) => id !== state.seriesId)?.id || state.seriesId;
      selectSeries(state.seriesId);
      void createQrPreview();
    } catch (error) {
      status(error.message, true);
    }
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-passport-calibration-element]");
    if (button) selectElement(button.dataset.passportCalibrationElement);
  });
  elements.series.addEventListener("change", () => selectSeries(elements.series.value));
  elements.duplicate.addEventListener("click", duplicate);
  elements.save.addEventListener("click", save);
  elements.reset.addEventListener("click", reset);
  [elements.x, elements.y, elements.width, elements.height, elements.fontSize].forEach((input) => input.addEventListener("change", updateFromInspector));
  elements.shape.addEventListener("change", () => {
    state.config.avatar.shape = elements.shape.value;
    if (state.config.avatar.shape === "rounded" && !state.config.avatar.radius) state.config.avatar.radius = 30;
    markDirty();
    render();
  });
  elements.radius.addEventListener("change", () => {
    state.config.avatar.radius = clamp(snap(elements.radius.value), 0, Math.min(state.config.avatar.width, state.config.avatar.height) / 2);
    markDirty();
    render();
  });
  elements.stage.addEventListener("pointerdown", beginPointer);
  elements.stage.addEventListener("pointermove", movePointer);
  elements.stage.addEventListener("pointerup", endPointer);
  elements.stage.addEventListener("pointercancel", endPointer);
  window.addEventListener("resize", renderStage);
  window.addEventListener("immigre:admin-authenticated", (event) => {
    state.adminUsername = String(event.detail?.username || "");
    state.adminPassword = String(event.detail?.password || "");
  });

  if (/^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewPassportAdmin")) {
    $("#adminLogin").hidden = true;
    $("#adminPanel").hidden = false;
    root.classList.add("is-local-preview");
  }

  // Admin tool: its data (calibration API, passport catalogue, QR preview) only loads when the
  // admin page is opened, not for every visitor of the site.
  let initialized = false;
  const start = () => {
    if (initialized) return;
    initialized = true;
    void initialize();
  };
  if (document.body.dataset.page === "admin" || root.classList.contains("is-local-preview")) start();
  else {
    const observer = new MutationObserver(() => {
      if (document.body.dataset.page !== "admin") return;
      observer.disconnect();
      start();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-page"] });
  }
})();

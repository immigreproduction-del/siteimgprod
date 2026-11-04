(() => {
  "use strict";

  const catalogUrl = "/assets/passport/passport-series.json?v=2";
  const calibrationUrl = "/api/passport-calibration";
  let catalogRequest = null;

  function mergeCalibration(series, calibration) {
    if (!calibration) return series;
    const next = {
      ...series,
      avatar: { ...series.avatar, ...calibration.avatar },
      qr: { ...series.qr, ...calibration.qr },
      signatureImage: { ...series.signatureImage, ...calibration.signatureImage },
      fields: { ...series.fields },
    };
    Object.keys(series.fields || {}).forEach((key) => {
      next.fields[key] = { ...series.fields[key], ...calibration.fields?.[key] };
      if (next.fields[key].width && !calibration.fields?.[key]?.maxWidth) next.fields[key].maxWidth = next.fields[key].width;
    });
    return next;
  }

  function loadCatalog() {
    if (!catalogRequest) catalogRequest = Promise.all([
      fetch(catalogUrl, { cache: "force-cache" }).then((response) => {
        if (!response.ok) throw new Error("Catalogue des passeports indisponible.");
        return response.json();
      }),
      fetch(calibrationUrl, { cache: "no-store" }).then((response) => response.ok ? response.json() : {}).catch(() => ({})),
    ]).then(([catalog, saved]) => ({
      ...catalog,
      series: catalog.series.map((series) => mergeCalibration(series, saved.calibrations?.[series.id])),
    }));
    return catalogRequest;
  }

  function resolveSeries(catalog, seriesId) {
    return catalog.series.find(({ id }) => id === seriesId)
      || catalog.series.find(({ id }) => id === catalog.defaultSeries)
      || catalog.series[0];
  }

  function loadImage(url, fallback = "/assets/logos/immigre-production-logo.png") {
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = () => {
        if (url === fallback) return resolve(null);
        loadImage(fallback, fallback).then(resolve);
      };
      image.src = url || fallback;
    });
  }

  function avatarPath(context, box) {
    context.beginPath();
    if (box.shape === "rectangle") {
      context.rect(box.x, box.y, box.width, box.height);
      context.closePath();
      return;
    }
    if (box.shape === "circle") {
      context.arc(box.x + box.width / 2, box.y + box.height / 2, Math.min(box.width, box.height) / 2, 0, Math.PI * 2);
      context.closePath();
      return;
    }
    if (box.shape === "rounded") {
      const radius = Math.min(Number(box.radius || 0), box.width / 2, box.height / 2);
      context.moveTo(box.x + radius, box.y);
      context.lineTo(box.x + box.width - radius, box.y);
      context.quadraticCurveTo(box.x + box.width, box.y, box.x + box.width, box.y + radius);
      context.lineTo(box.x + box.width, box.y + box.height - radius);
      context.quadraticCurveTo(box.x + box.width, box.y + box.height, box.x + box.width - radius, box.y + box.height);
      context.lineTo(box.x + radius, box.y + box.height);
      context.quadraticCurveTo(box.x, box.y + box.height, box.x, box.y + box.height - radius);
      context.lineTo(box.x, box.y + radius);
      context.quadraticCurveTo(box.x, box.y, box.x + radius, box.y);
      context.closePath();
      return;
    }
    context.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
  }

  function drawCover(context, image, box) {
    if (!image) return;
    const ratio = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    context.save();
    avatarPath(context, box);
    context.clip();
    context.drawImage(image, box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
    context.restore();
  }

  function drawContain(context, image, box, color = "") {
    if (!image) return;
    let source = image;
    if (color) {
      const tinted = document.createElement("canvas");
      tinted.width = image.naturalWidth;
      tinted.height = image.naturalHeight;
      const tintedContext = tinted.getContext("2d");
      tintedContext.drawImage(image, 0, 0);
      tintedContext.globalCompositeOperation = "source-in";
      tintedContext.fillStyle = color;
      tintedContext.fillRect(0, 0, tinted.width, tinted.height);
      source = tinted;
    }
    const ratio = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    context.drawImage(source, box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
  }

  function formatRegistrationDate(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Date inconnue";
    return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric" }).format(date);
  }

  function displayMemberId(value) {
    const normalized = String(value || "000000").replace(/[^a-z0-9]/gi, "").toUpperCase();
    return `IM-${(normalized + "00000000").slice(0, 8)}`;
  }

  function displayLevel(value) {
    if (value && typeof value === "object") return `Niveau ${Number(value.level || 1)}${value.name ? ` - ${value.name}` : ""}`;
    const text = String(value || "1").trim();
    return /^niveau\b/i.test(text) ? text : `Niveau ${text}`;
  }

  function drawFittedText(context, value, field, series) {
    const text = String(value || "");
    let size = Number(field.fontSize || 36);
    const minimum = Number(field.minFontSize || 22);
    const family = series.fontFamily || 'Georgia, "Times New Roman", serif';
    do {
      context.font = `500 ${size}px ${family}`;
      if (context.measureText(text).width <= Number(field.maxWidth) || size <= minimum) break;
      size -= 1;
    } while (size >= minimum);
    context.fillStyle = series.textColor;
    context.strokeStyle = series.textStroke || "transparent";
    context.lineWidth = 2;
    context.textAlign = field.align === "center" ? "center" : "left";
    context.textBaseline = "alphabetic";
    context.strokeText(text, field.x, field.y);
    context.fillText(text, field.x, field.y);
  }

  function profileUrl(memberId) {
    const url = new URL("https://immigreprod.pages.dev/social-app/");
    url.searchParams.set("view", "profile");
    url.searchParams.set("userId", String(memberId));
    return url.toString();
  }

  async function getSeries() {
    const catalog = await loadCatalog();
    return {
      defaultSeries: catalog.defaultSeries,
      series: catalog.series.map(({ id, label, templateUrl }) => ({ id, label, templateUrl })),
    };
  }

  async function generatePassport({ username, createdAt, memberId, level, avatarUrl, signatureDataUrl, series: seriesId }) {
    if (!username || !memberId) throw new TypeError("Données membre incomplètes.");
    if (!signatureDataUrl) throw new TypeError("Signature membre manquante.");
    if (!window.ImmigreQRCode?.toDataURL) throw new Error("Générateur QR indisponible.");
    const catalog = await loadCatalog();
    const series = resolveSeries(catalog, seriesId);
    const qrDataUrl = await window.ImmigreQRCode.toDataURL(profileUrl(memberId), {
      width: series.qr.size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: `${series.qr.dark}ff`, light: `${series.qr.light}ff` },
    });
    const [template, avatar, qr, signature] = await Promise.all([
      loadImage(series.templateUrl),
      loadImage(avatarUrl),
      loadImage(qrDataUrl),
      loadImage(signatureDataUrl, signatureDataUrl),
    ]);
    if (!template || !qr || !signature) throw new Error("Ressources du passeport indisponibles.");

    const canvas = document.createElement("canvas");
    canvas.width = catalog.width;
    canvas.height = catalog.height;
    const context = canvas.getContext("2d", { alpha: false });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(template, 0, 0, catalog.width, catalog.height);
    drawCover(context, avatar, series.avatar);
    context.drawImage(qr, series.qr.x, series.qr.y, series.qr.size, series.qr.size);
    drawFittedText(context, username, series.fields.username, series);
    drawFittedText(context, formatRegistrationDate(createdAt), series.fields.createdAt, series);
    drawFittedText(context, displayMemberId(memberId), series.fields.memberId, series);
    drawFittedText(context, displayLevel(level), series.fields.level, series);
    drawContain(context, signature, series.signatureImage, series.signatureImage.color);

    return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Export PNG impossible.")), "image/png"));
  }

  window.ImmigrePassport = { generatePassport, getSeries };
})();

(() => {
  "use strict";

  const templateUrl = "/assets/passport/member-passport-template.png";
  const layoutUrl = "/assets/passport/passport-layout.json";
  let layoutRequest = null;

  function loadLayout() {
    if (!layoutRequest) layoutRequest = fetch(layoutUrl, { cache: "force-cache" }).then((response) => {
      if (!response.ok) throw new Error("Plan du passeport indisponible.");
      return response.json();
    });
    return layoutRequest;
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

  function drawCover(context, image, box) {
    if (!image) return;
    const ratio = Math.max(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    context.save();
    context.beginPath();
    context.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
    context.clip();
    context.drawImage(image, box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
    context.restore();
  }

  function drawContain(context, image, box) {
    if (!image) return;
    const ratio = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    context.drawImage(image, box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height);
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

  function drawFittedText(context, value, field) {
    const text = String(value || "");
    let size = Number(field.fontSize || 36);
    const minimum = Number(field.minFontSize || 22);
    const family = 'Georgia, "Times New Roman", serif';
    do {
      context.font = `500 ${size}px ${family}`;
      if (context.measureText(text).width <= Number(field.maxWidth) || size <= minimum) break;
      size -= 1;
    } while (size >= minimum);
    context.fillStyle = "#d8b469";
    context.strokeStyle = "#0b0b0b";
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

  async function generatePassport({ username, createdAt, memberId, level, avatarUrl, signatureDataUrl }) {
    if (!username || !memberId) throw new TypeError("Données membre incomplètes.");
    if (!signatureDataUrl) throw new TypeError("Signature membre manquante.");
    if (!window.ImmigreQRCode?.toDataURL) throw new Error("Générateur QR indisponible.");
    const layout = await loadLayout();
    const qrTarget = profileUrl(memberId);
    const qrDataUrl = await window.ImmigreQRCode.toDataURL(qrTarget, {
      width: layout.qr.size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: `${layout.ink}ff`, light: `${layout.gold}ff` },
    });
    const [template, avatar, qr, signature] = await Promise.all([loadImage(templateUrl), loadImage(avatarUrl), loadImage(qrDataUrl), loadImage(signatureDataUrl, signatureDataUrl)]);
    if (!template || !qr || !signature) throw new Error("Ressources du passeport indisponibles.");

    const canvas = document.createElement("canvas");
    canvas.width = layout.width;
    canvas.height = layout.height;
    const context = canvas.getContext("2d", { alpha: false });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(template, 0, 0, layout.width, layout.height);
    drawCover(context, avatar, layout.avatar);
    context.drawImage(qr, layout.qr.x, layout.qr.y, layout.qr.size, layout.qr.size);
    drawFittedText(context, username, layout.fields.username);
    drawFittedText(context, formatRegistrationDate(createdAt), layout.fields.createdAt);
    drawFittedText(context, displayMemberId(memberId), layout.fields.memberId);
    drawFittedText(context, displayLevel(level), layout.fields.level);
    drawContain(context, signature, layout.signatureImage);

    return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Export PNG impossible.")), "image/png"));
  }

  window.ImmigrePassport = { generatePassport };
})();

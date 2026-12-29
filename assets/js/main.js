const CFG = window.CLUB_CONFIG || {};

// Membresía: enlaces de pago y comunidad
document.querySelectorAll("[data-link]").forEach((link) => {
  const url = CFG[link.dataset.link];
  if (url) return void (link.href = url);
  link.addEventListener("click", (event) => {
    event.preventDefault();
    document.getElementById("pay-note").textContent = "Vista previa: este enlace estará disponible muy pronto.";
  });
});

// Video
const video = document.getElementById("video");
if (video) {
  const noMusic = new URLSearchParams(location.search).get("v") === "sin-musica";
  const url = (noMusic && CFG.VSL_URL_SIN_MUSICA) || CFG.VSL_URL;
  if (url) {
    const isFile = /\.(mp4|webm)(\?|$)/i.test(url);
    const player = document.createElement(isFile ? "video" : "iframe");
    player.src = url;
    if (isFile) { player.controls = true; player.playsInline = true; }
    else { player.allow = "autoplay; fullscreen"; player.title = "Video"; }
    video.replaceChildren(player);
  }
}

// Formulario de calificación
const quiz = document.getElementById("quiz");
if (quiz) {
  const $ = (id) => document.getElementById(id);
  const modal = $("modal");
  const fields = [...quiz.querySelectorAll("fieldset")];
  let index = 0;

  const checked = (name) => quiz.querySelector(`[name="${name}"]:checked`);
  const qualifiesProfile = () => checked("situacion")?.dataset.route !== "no";
  // Quien no tiene negocio omite las preguntas 2 y 3
  const steps = () => fields.filter((f) => qualifiesProfile() || !["p2", "p3"].includes(f.dataset.step));

  const show = () => {
    const list = steps();
    fields.forEach((f) => (f.hidden = f !== list[index]));
    $("count").textContent = `Paso ${index + 1} de ${list.length}`;
    $("bar").style.width = `${((index + 1) / list.length) * 100}%`;
    $("back").style.visibility = index ? "visible" : "hidden";
    $("next").textContent = index === list.length - 1 ? "Elegir fecha y hora" : "Continuar";
    $("error").textContent = "";
    modal.scrollTop = 0;
  };

  const problem = (field) => {
    if (field.dataset.step === "contacto") {
      const empty = [...field.querySelectorAll("[required]")].find((i) => !i.value.trim());
      if (empty) return "Completa todos tus datos para continuar.";
      if (!quiz.email.checkValidity()) return "Revisa tu correo electrónico.";
      if (quiz.whatsapp.value.replace(/\D/g, "").length < 10) return "Escribe tu WhatsApp con código de área (mínimo 10 dígitos).";
      return "";
    }
    return field.querySelector("input:checked") ? "" : "Elige una opción para continuar.";
  };

  const destination = () => {
    const eligible = qualifiesProfile() && checked("compromiso")?.value === "si" && quiz.autoriza.checked;
    return eligible ? checked("facturacion").dataset.route : "membresia";
  };

  const save = (route) => {
    if (!CFG.LEAD_WEBHOOK_URL) return;
    const data = new FormData(quiz);
    const active = qualifiesProfile();
    // Siempre se envían los mismos campos para poder mapearlos en el CRM
    const lead = {
      nombre: data.get("nombre"),
      apellido: data.get("apellido"),
      email: data.get("email"),
      whatsapp: data.get("whatsapp"),
      autoriza: quiz.autoriza.checked ? "si" : "no",
      situacion: data.get("situacion") || "",
      facturacion: (active && data.get("facturacion")) || "",
      desafios: active ? data.getAll("desafios").join(" | ") : "",
      compromiso: data.get("compromiso") || "",
      destino: route || "registro",
    };
    fetch(CFG.LEAD_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify(lead) }).catch(() => {});
  };

  const finish = () => {
    const route = destination();
    save(route);
    quiz.hidden = true;
    const result = $("result");
    result.hidden = false;
    if (route === "membresia") {
      result.innerHTML = `<h2>Tu siguiente paso es el Club</h2><p>Por ahora no vamos a agendar una llamada. Puedes empezar a construir tu empresa con la membresía desde $47 al mes.</p>
        <a class="btn" href="membresia.html">Ver la membresía</a><button type="button" class="link" data-close style="display:block;margin:16px auto 0">Cerrar</button>`;
    } else {
      const url = route === "estrategico" ? CFG.CALENDAR_ESTRATEGICO : CFG.CALENDAR_ASESOR;
      result.innerHTML = url
        ? `<h2>Elige fecha y hora</h2><iframe title="Calendario"></iframe>`
        : `<h2>Elige fecha y hora</h2><p>Vista previa: aquí aparecerá el calendario <b>${route === "estrategico" ? "estratégico" : "de asesoría"}</b>.</p>`;
      if (url) {
        // El calendario recibe los datos ya escritos para no pedirlos otra vez
        const booking = new URL(url);
        const fields = { first_name: "nombre", last_name: "apellido", email: "email", phone: "whatsapp" };
        for (const [param, name] of Object.entries(fields)) booking.searchParams.set(param, quiz[name].value.trim());
        result.querySelector("iframe").src = booking;
        modal.classList.add("wide");
      }
      result.insertAdjacentHTML("beforeend", `<button type="button" class="link" data-close>Cerrar</button>`);
    }
    result.querySelector("[data-close]")?.focus();
  };

  quiz.addEventListener("submit", (event) => {
    event.preventDefault();
    const field = steps()[index];
    const message = problem(field);
    if (message) return void ($("error").textContent = message);
    if (field.dataset.step === "contacto") save();
    if (index === steps().length - 1) return finish();
    index += 1;
    show();
  });
  $("back").addEventListener("click", () => { index -= 1; show(); });
  modal.addEventListener("click", (event) => event.target.closest("[data-close]") && modal.close());
  document.querySelectorAll("[data-open]").forEach((button) => button.addEventListener("click", () => {
    quiz.reset();
    modal.classList.remove("wide");
    quiz.hidden = false;
    $("result").hidden = true;
    index = 0;
    show();
    modal.showModal();
  }));
}

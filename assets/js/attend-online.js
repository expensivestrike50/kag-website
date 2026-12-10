/* Attend Online player: local chat, heart toggle, invite share */
(function () {
  "use strict";

  const list = document.querySelector("[data-ao-messages]");
  const form = document.querySelector("[data-ao-chat]");
  if (list) list.scrollTop = list.scrollHeight;

  if (form && list) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = form.querySelector("input[name=message]");
      const text = input.value.trim();
      if (!text) return;
      const li = document.createElement("li");
      li.className = "ao-msg";
      li.innerHTML = '<span class="ao-avatar" aria-hidden="true">Y</span><div class="ao-msg__body"><div class="ao-msg__head"><span class="ao-msg__name">You</span></div><p class="ao-msg__text"></p></div>';
      li.querySelector(".ao-msg__text").textContent = text;
      list.appendChild(li);
      list.scrollTop = list.scrollHeight;
      input.value = "";
    });
  }

  const heart = document.querySelector("[data-ao-heart]");
  if (heart) {
    heart.addEventListener("click", () => {
      const on = heart.classList.toggle("is-active");
      heart.setAttribute("aria-pressed", String(on));
    });
  }

  const share = document.querySelector("[data-ao-share]");
  if (share) {
    share.addEventListener("click", async () => {
      const data = { title: "Kingdom Alignment Church — Live", url: location.href.split("#")[0] };
      try {
        if (navigator.share) { await navigator.share(data); return; }
        await navigator.clipboard.writeText(data.url);
        const label = share.textContent;
        share.textContent = "Link copied";
        setTimeout(() => { share.textContent = label; }, 1800);
      } catch (err) { /* share cancelled */ }
    });
  }
})();

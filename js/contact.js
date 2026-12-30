/* The email address in Get in touch. A click also copies it. On a computer with no email app set up, a mail link does
   nothing at all, so there it opens a new message in Gmail, and offers Outlook and the email app under it.
   Phones always have an email app. It is plain HTML and works without this. */
(() => {
  "use strict";

  const address = document.getElementById("email-address");
  const status = document.getElementById("contact-status");
  const email = address.textContent.trim();
  const mail = address.href;
  const onComputer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const to = encodeURIComponent(email);

  const newTab = (link, href) => Object.assign(link, { href, target: "_blank", rel: "noopener noreferrer" });
  const linkTo = (text, href) => Object.assign(document.createElement("a"), { textContent: text, href });

  if (onComputer) {
    newTab(address, `https://mail.google.com/mail/?view=cm&fs=1&to=${to}`);
    address.append(Object.assign(document.createElement("span"), { className: "visually-hidden", textContent: " (opens Gmail in new tab)" }));
  }

  address.addEventListener("click", async () => {
    const copied = await navigator.clipboard?.writeText(email).then(() => " The address is copied too.", () => "") ?? "";
    if (!onComputer) {
      status.textContent = `Opening your email app.${copied}`;
      return;
    }
    const outlook = newTab(linkTo("Outlook"), `https://outlook.live.com/mail/0/deeplink/compose?to=${to}`);
    status.replaceChildren(`Gmail opens in a new tab.${copied} Not on Gmail? Use `, outlook, " or ", linkTo("your email app", mail), ".");
  });
})();

// Voltage Bids Prototype Bootstrap — Wire Prototype Controls, Timer & Initial Render
(function (global) {
  const VB = global.VB;
  const { Store, setState, renderAll, syncAuctionStatuses, switchPersona, openFlowGuideModal, selectGuidedFlow, toast, closeModal } = VB;

  function bindUiControls() {
    const toggleBtn = document.getElementById("protoDrawerToggle");
    const closeDrawer = document.getElementById("closeProtoDrawerBtn");
    const drawer = document.getElementById("protoDrawer");
    if (toggleBtn && drawer) toggleBtn.addEventListener("click", () => drawer.classList.toggle("hidden"));
    if (closeDrawer && drawer) closeDrawer.addEventListener("click", () => drawer.classList.add("hidden"));

    const personaSel = document.getElementById("personaSwitcher");
    if (personaSel) personaSel.addEventListener("change", (e) => switchPersona(e.target.value));

    const flowSel = document.getElementById("guidedFlowSelect");
    if (flowSel) flowSel.addEventListener("change", (e) => selectGuidedFlow(e.target.value));

    const flowBtn = document.getElementById("openFlowGuideBtn");
    if (flowBtn) flowBtn.addEventListener("click", () => openFlowGuideModal("interactive"));

    const resetBtn = document.getElementById("resetDemoBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const fresh = Store.resetState();
        setState(fresh);
        if (flowSel) flowSel.value = "";
        toast("Sandbox demo state reset to initial seed.", "success");
        renderAll();
      });
    }

    const closeMod = document.getElementById("closeModalBtn");
    const backdrop = document.getElementById("modalBackdrop");
    if (closeMod) closeMod.addEventListener("click", closeModal);
    if (backdrop) backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
  }

  function startTimer() {
    if (typeof global.setInterval !== "function") return;
    global.setInterval(() => {
      const transitioned = syncAuctionStatuses();
      if (transitioned) {
        renderAll();
      } else {
        document.querySelectorAll(".countdown-chip").forEach((el) => {
          const card = el.closest(".card-lot");
          if (card) return;
        });
      }
    }, 1000);
  }

  bindUiControls();
  renderAll();
  startTimer();
})(window);

function CustomSwingToggle(obj) {
    CustomSwing = obj.checked;
    PollList.forEach(function (element) {
        var input = document.getElementById(element + "Swing").querySelector("input");
        input.readOnly = !CustomSwing;
    });
    if (CustomSwing) {
        // custom swings apply to every party group separately
        SwingMerged = [];
        NationalBase = ComputeBase(RawData[RawData.length - 1] || [], []);
    }
    if (window.SetSwingPanelState) { SetSwingPanelState(); }
}

function ChangeCustomSwing(object) {
    object.value = Number(object.value).toFixed(2);
    var ParentID = object.parentElement.id.split("Swing")[0];
    Swing[ParentID] = Number(object.value);
    UpdateSwingTotal(Swing);
    if (CustomSwing) { UpdatePollBar(); }
}

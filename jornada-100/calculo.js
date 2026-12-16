/* Cálculo independente do percentual arredondado do site. */
const Jornada100 = (() => {
  function minutes(value) {
    const m = /^(\d{2}):([0-5]\d)$/.exec(value.trim());
    return m && +m[1] < 24 ? +m[1] * 60 + +m[2] : null;
  }
  function clock(n) {
    const v = Math.ceil(n);
    return `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}${v >= 1440 ? ' (+1 dia)' : ''}`;
  }
  function punchTime(value) {
    // O ifPonto pode anexar o indicador "e" à marcação real.
    const match = /^(\d{2}:[0-5]\d)\s*e?$/i.exec(value.trim());
    return match ? match[1] : value.trim();
  }
  function calculate(punches, target, now) {
    if (!Number.isInteger(target) || target <= 0 || target >= 1440) return {error: 'Confira a carga diária.'};
    if (!punches.length) return {error: 'Aguardando a primeira batida real do dia.'};
    const times = punches.map(value => minutes(punchTime(value)));
    if (times.some((v,i) => v === null || v > now || (i > 0 && v <= times[i-1]))) {
      return {error: 'Horários inconsistentes ou jornada atravessando a meia-noite. Confira o espelho.'};
    }
    let worked = 0, reached = null;
    for (let i=0; i<times.length; i+=2) {
      const end = times[i+1] ?? now;
      if (reached === null && worked + end-times[i] >= target) reached = times[i] + target-worked;
      worked += end-times[i];
    }
    const active = times.length % 2 === 1;
    const remaining = Math.max(0, target-worked);
    return {worked, remaining, active, reached, finish: reached ?? (active ? now+remaining : null)};
  }
  return {minutes, clock, punchTime, calculate};
})();
if (typeof module !== 'undefined') module.exports = Jornada100;

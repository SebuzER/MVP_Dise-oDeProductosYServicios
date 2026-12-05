const el = id => document.getElementById(id);
let state;
let timer;

function arrive() {
  const ticket = state.tickets.length + 1;
  state.tickets.push({ticket, arrival: state.minute});
  state.queue.push(ticket);
  state.baseline.push(ticket);
  return ticket;
}

function label(ticket) {
  return 'T-' + String(ticket).padStart(3, '0');
}

function record(message) {
  state.events.unshift({minute:state.minute,message});
  state.events.length = Math.min(8, state.events.length);
}

function reset() {
  stopAuto();
  state = {desks:[], minute:0, mode:'closed', queue:[], baseline:[], tickets:[], events:[], call:''};
  for (let i = 0; i < Number(el('scenario').value); i++) arrive();
  record('Inicio con ' + state.queue.length + ' clientes en espera.');
  render();
}

function advance() {
  const calls = [];

  const capacity = state.mode === 'open' ? 2 : 1;
  for (let desk = 1; desk <= capacity && state.queue.length; desk++) {
    const ticket = state.queue.shift();
    const client = state.tickets[ticket - 1];
    state.desks[desk - 1] = label(ticket);
    if (capacity === 2) state.usedSupport = true;
    client.desk = desk;
    client.wait = state.minute - client.arrival;
    calls.push(label(ticket) + ' → caja ' + desk);
  }
  if (state.baseline.length) {
    const client = state.tickets[state.baseline.shift() - 1];
    client.reference = state.minute - client.arrival;
  }
  state.call = calls.join(' · ') || 'Fila vacía en esta ronda.';
  state.minute++;
  for (const message of calls.length ? calls : ['No había clientes por atender']) record(message);

  render();
}

function render() {
  const open = state.mode === 'open';
  const pending = state.mode === 'pending';
  const size = state.queue.length;
  el('count').textContent = size;
  el('tickets').replaceChildren(...state.queue.slice(0,8).map(ticket => {
    const chip = document.createElement('span');
    chip.title = label(ticket);
    chip.setAttribute('aria-label',label(ticket));
    return chip;
  }));
  el('upcoming').textContent = size ? label(state.queue[0]) : 'Fila vacía';
  el('desk1').textContent = state.desks[0] || 'Disponible';
  el('desk2').textContent = open ? state.desks[1] || 'Disponible' : 'Cerrada';
  el('next').textContent = size ? 'Siguiente turno: ' + label(state.queue[0]) : 'Todos los turnos fueron llamados.';
  el('status').textContent = open ? 'Abierta' : pending ? 'Apoyo solicitado' : 'Cerrada';
  el('notice').textContent = open ? 'El refuerzo atiende desde la fila única.' : pending ? 'Colaborador de apoyo: confirma cuando estés en caja.' : size >= 4 ? 'Se alcanzó el umbral de cuatro personas.' : 'El refuerzo se solicita desde cuatro personas en espera.';
  el('support').textContent = open ? 'Finalizar refuerzo' : pending ? 'Confirmar apertura' : 'Solicitar apoyo';
  el('support').disabled = !open && !pending && size < 4;
  el('call').textContent = state.call;
  el('clock').textContent = state.minute + ' min';
  const served = state.tickets.filter(c => c.wait !== undefined);
  const paired = served.filter(c => c.reference !== undefined);
  const mean = (list, key) => list.reduce((sum,c) => sum + c[key], 0) / list.length;
  const fmt = n => n.toLocaleString('es-PE',{maximumFractionDigits:1}) + ' min';
  el('served').textContent = served.length;
  el('avg').textContent = state.usedSupport && paired.length ? fmt(mean(paired,'wait')) : '—';
  const reference = mean(paired,'reference');
  el('base').textContent = paired.length ? fmt(reference) : '—';
  el('comparison').textContent = state.usedSupport && reference > 0
    ? 'Reducción simulada: ' + Math.round(100 * (1 - mean(paired,'wait') / reference)) + ' % · Comparación de ' + paired.length + ' turnos atendidos en ambos escenarios.'
    : 'Avanza más rondas para comparar turnos con espera en ambos escenarios.';
  el('minute').textContent = el('timerCount').textContent = state.minute;
  el('badge').textContent = size + ' en fila';
  el('tag1').textContent = state.desks[0] ? 'Último llamado' : 'Abierta';
  el('tag2').textContent = open ? (state.desks[1] ? 'Último llamado' : 'Abierta') : '';
  el('events').textContent = state.events.length + ' eventos';
  el('log').replaceChildren(...state.events.map(({message,minute}) => {
    const item = document.createElement('li');
    item.textContent = message;
    const stamp = document.createElement('time');
    stamp.textContent = 'Min ' + minute;
    item.append(stamp);
    return item;
  }));
}
el('arrival').onclick = () => {record('Llegó el turno ' + label(arrive())); render();};
el('support').onclick = () => {
  if (state.mode === 'closed' && state.queue.length < 4) return;
  if (state.mode === 'open') state.desks[1] = null;
  state.mode = {closed:'pending',pending:'open',open:'closed'}[state.mode];
  record({pending:'El cajero solicitó apoyo.',open:'El colaborador abrió la caja 2.',closed:'El colaborador finalizó el refuerzo.'}[state.mode]);
  render();
};
el('round').onclick = advance;
el('reset').onclick = reset;
function stopAuto() {
  clearInterval(timer);
  timer = null;
  el('auto').textContent = 'Iniciar automático';
}
el('auto').onclick = () => {
  if (timer) return stopAuto();

  timer = setInterval(advance, 1500);
  el('auto').textContent = 'Pausar automático';
};
el('scenario').onchange = reset;
el('download').onclick = () => {
  const rows = [['Turno','Minuto de llegada','Caja','Espera simulada (min)','Espera con una caja (min)'],
    ...state.tickets.map(c => [label(c.ticket),c.arrival,c.desk ?? '',c.wait ?? '',c.reference ?? ''])];
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tambo-turnos.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
const tabs = document.querySelectorAll('[data-view]');
function showView(view) {
  for (const tab of tabs) {
    const selected = tab.dataset.view === view;
    el(tab.dataset.view).hidden = !selected;
    tab.setAttribute('aria-pressed', String(selected));
  }
}
for (const tab of tabs) tab.onclick = () => showView(tab.dataset.view);
showView('panel');
reset();

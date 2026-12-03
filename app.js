const el = id => document.getElementById(id);
let state;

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
  state.events.unshift('Min ' + state.minute + ' · ' + message);
  state.events.length = Math.min(6, state.events.length);
}

function reset() {
  state = {minute:0, mode:'closed', queue:[], baseline:[], tickets:[], events:[], call:''};
  for (let i = 0; i < 4; i++) arrive();
  record('Inicio con cuatro clientes en espera.');
  render();
}

function advance() {
  const calls = [];
  const capacity = state.mode === 'open' ? 2 : 1;
  for (let desk = 1; desk <= capacity && state.queue.length; desk++) {
    const ticket = state.queue.shift();
    const client = state.tickets[ticket - 1];
    client.wait = state.minute - client.arrival;
    calls.push(label(ticket) + ' → caja ' + desk);
  }
  if (state.baseline.length) {
    const client = state.tickets[state.baseline.shift() - 1];
    client.reference = state.minute - client.arrival;
  }
  state.call = calls.join(' · ') || 'Fila vacía en esta ronda.';
  record(state.call);
  state.minute++;
  render();
}

function render() {
  const open = state.mode === 'open';
  const pending = state.mode === 'pending';
  const size = state.queue.length;
  el('count').textContent = size;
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
  el('avg').textContent = paired.length ? fmt(mean(paired,'wait')) : '—';
  const reference = mean(paired,'reference');
  el('base').textContent = paired.length ? fmt(reference) : '—';
  el('comparison').textContent = reference > 0
    ? 'Reducción simulada: ' + Math.round(100 * (1 - mean(paired,'wait') / reference)) + ' % · Comparación de ' + paired.length + ' turnos atendidos en ambos escenarios.'
    : 'Avanza más rondas para comparar turnos con espera en ambos escenarios.';
  el('log').replaceChildren(...state.events.map(message => {
    const item = document.createElement('li');
    item.textContent = message;
    return item;
  }));
}
el('arrival').onclick = () => {record('Llegó el turno ' + label(arrive())); render();};
el('support').onclick = () => {
  if (state.mode === 'closed' && state.queue.length < 4) return;
  state.mode = {closed:'pending',pending:'open',open:'closed'}[state.mode];
  record({pending:'El cajero solicitó apoyo.',open:'El colaborador abrió la caja 2.',closed:'El colaborador finalizó el refuerzo.'}[state.mode]);
  render();
};
el('round').onclick = advance;
el('reset').onclick = reset;
reset();

const SERVICOS = [
  { id: 'corte', nome: 'Corte', duracao: 30, preco: 45 },
  { id: 'barba', nome: 'Barba', duracao: 30, preco: 35 },
  { id: 'corte-barba', nome: 'Corte e barba', duracao: 60, preco: 75 },
  { id: 'luzes', nome: 'Luzes', duracao: 90, preco: 120 },
];

// horario de cada dia da semana, 0 e domingo; null e fechado
const EXPEDIENTE = [null, null, [9, 19], [9, 19], [9, 19], [9, 19], [8, 17]];
const ALMOCO = [12 * 60, 13 * 60];
const PASSO = 30;
const CHAVE = 'esquina21:agendamentos';
// a versao antiga guardava no localStorage, que nao expira; apaga o que ficou
localStorage.removeItem(CHAVE);

const real = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const servico = id => SERVICOS.find(s => s.id === id);
const minutos = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function iso(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function diasDepois(n, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

function expediente(data) {
  return EXPEDIENTE[new Date(`${data}T12:00`).getDay()];
}

// sessionStorage: a demonstracao volta aos exemplos quando a aba fecha
function carregar() {
  const salvo = sessionStorage.getItem(CHAVE);
  let lista = salvo ? JSON.parse(salvo) : [];
  // exemplos que ja passaram todos dao lugar a novos; o que a pessoa agendou fica
  // shortcut: exemplo novo pode cair no mesmo horario de um agendamento antigo da pessoa, so acontece pra quem volta dias depois
  if (!lista.some(a => a.id.startsWith('ex') && a.data >= iso(new Date()))) {
    lista = lista.filter(a => !a.id.startsWith('ex')).concat(exemplos());
    salvar(lista);
  }
  return lista;
}

function salvar(lista) {
  sessionStorage.setItem(CHAVE, JSON.stringify(lista));
}

// diz se um atendimento comecando em inicio cabe no dia sem bater em nada
function cabe(inicio, duracao, fim, ocupados) {
  if (inicio + duracao > fim) return false;
  if (inicio < ALMOCO[1] && inicio + duracao > ALMOCO[0]) return false;
  for (let t = inicio; t < inicio + duracao; t += PASSO) {
    if (ocupados.has(t)) return false;
  }
  return true;
}

// lista os horarios do dia com o estado de cada um: livre, ocupado ou indisponivel
function horariosDoDia(data, agendamentos, duracao, agora = new Date()) {
  const exp = expediente(data);
  if (!exp) return [];
  const ocupados = new Set();
  agendamentos.filter(a => a.data === data).forEach(a => {
    for (let t = minutos(a.hora); t < minutos(a.hora) + servico(a.servico).duracao; t += PASSO) ocupados.add(t);
  });
  const agoraMin = data === iso(agora) ? agora.getHours() * 60 + agora.getMinutes() : -1;
  const lista = [];
  for (let t = exp[0] * 60; t < exp[1] * 60; t += PASSO) {
    if (t >= ALMOCO[0] && t < ALMOCO[1]) continue;
    let estado = 'livre';
    if (ocupados.has(t)) estado = 'ocupado';
    else if (t <= agoraMin || !cabe(t, duracao, exp[1] * 60, ocupados)) estado = 'indisponivel';
    lista.push({ hora: hhmm(t), estado });
  }
  return lista;
}

function vagasNoDia(data, agendamentos, duracao, agora = new Date()) {
  return horariosDoDia(data, agendamentos, duracao, agora).filter(h => h.estado === 'livre').length;
}

// deixa o telefone no formato (11) 91234-5678 enquanto a pessoa digita
function formatarTelefone(valor) {
  const d = valor.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const meio = d.length === 11 ? 7 : 6;
  if (d.length <= meio) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}`;
}

// proximos dias em que a barbearia abre
function proximosDias(qtd, agora = new Date()) {
  const dias = [];
  for (let i = 0; dias.length < qtd; i++) {
    const d = iso(diasDepois(i, agora));
    if (expediente(d)) dias.push(d);
  }
  return dias;
}

// agendamentos de exemplo na primeira visita, de uma semana atras ate dez dias pra frente
function exemplos() {
  const nomes = ['Rafael Lima', 'Bruno Costa', 'Diego Alves', 'Marcos Rocha', 'Thiago Nunes', 'Felipe Ramos', 'Gustavo Pires', 'Leonardo Dias', 'André Souza', 'Caio Martins', 'Vinícius Melo', 'Pedro Henrique', 'Otávio Reis'];
  const modelo = [['09:00', 'corte'], ['09:30', 'barba'], ['10:00', 'corte-barba'], ['11:00', 'corte'], ['13:00', 'luzes'], ['14:30', 'corte'], ['15:00', 'barba'], ['16:00', 'corte-barba'], ['17:30', 'corte'], ['18:00', 'corte']];
  const lista = [];
  let n = 0;
  for (let i = -7; i <= 10; i++) {
    const data = iso(diasDepois(i));
    const exp = expediente(data);
    if (!exp) continue;
    modelo.forEach(([hora, s], j) => {
      // pula alguns horarios pra agenda nao ficar sempre igual
      if ((i + j * 2 + 21) % 4 === 0) return;
      if (minutos(hora) + servico(s).duracao > exp[1] * 60) return;
      // o que ja passou aparece como atendido, com uma falta de vez em quando
      const passou = new Date(`${data}T${hora}`) < new Date();
      const status = !passou ? 'agendado' : n % 11 === 5 ? 'faltou' : 'atendido';
      lista.push({ id: `ex${n}`, data, hora, servico: s, nome: nomes[n++ % nomes.length], telefone: '', status });
    });
  }
  return lista;
}

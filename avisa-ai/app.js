const CHAVE = 'avisa-ai:lembretes';
const CATEGORIAS = { casa: 'Casa', trabalho: 'Trabalho', saude: 'Saúde', contas: 'Contas', pessoal: 'Pessoal' };
const REPETIR = { dia: 'Todo dia', semana: 'Toda semana', mes: 'Todo mês' };

let lembretes = carregar();
let filtro = 'todas';
let editando = null;

function carregar() {
  const salvo = localStorage.getItem(CHAVE);
  return salvo ? JSON.parse(salvo) : exemplos();
}

function salvar() {
  localStorage.setItem(CHAVE, JSON.stringify(lembretes));
}

// data local no formato aaaa-mm-dd
function iso(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function diasDepois(n, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

function quando(r) {
  return new Date(`${r.data}T${r.hora}`);
}

// lembretes de exemplo na primeira visita
function exemplos() {
  const lista = [
    ['Pagar a conta de luz', -1, '18:00', 'nao', 'contas'],
    ['Tomar vitamina D', 0, '08:00', 'dia', 'saude'],
    ['Reunião com o fornecedor', 0, '15:30', 'nao', 'trabalho'],
    ['Levar o Thor ao veterinário', 1, '10:00', 'nao', 'pessoal'],
    ['Regar as plantas', 2, '19:00', 'semana', 'casa'],
    ['Enviar orçamento para a Dona Célia', 3, '14:00', 'nao', 'trabalho'],
    ['Pagar o aluguel', 5, '09:00', 'mes', 'contas'],
  ].map(([titulo, dias, hora, repetir, categoria], i) => ({
    id: String(i + 1), titulo, data: iso(diasDepois(dias)), hora, repetir, categoria, feito: false
  }));
  lista.push({ id: '8', titulo: 'Renovar a CNH', data: iso(diasDepois(-3)), hora: '11:00', repetir: 'nao', categoria: 'pessoal', feito: true });
  return lista;
}

// proxima data de um lembrete que repete, sempre depois de agora
function proximaOcorrencia(r, agora = new Date()) {
  const d = quando(r);
  const dia = r.diaMes || d.getDate();
  do {
    if (r.repetir === 'dia') d.setDate(d.getDate() + 1);
    if (r.repetir === 'semana') d.setDate(d.getDate() + 7);
    if (r.repetir === 'mes') {
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      // mes mais curto usa o ultimo dia dele
      const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(dia, ultimo));
    }
  } while (d <= agora);
  return d;
}

function estaAtrasado(r, agora = new Date()) {
  return !r.feito && quando(r) < agora;
}

function grupo(r, agora = new Date()) {
  if (r.feito) return 'feitos';
  if (estaAtrasado(r, agora)) return 'atrasados';
  if (r.data === iso(agora)) return 'hoje';
  if (r.data === iso(diasDepois(1, agora))) return 'amanha';
  return 'proximos';
}

function rotuloData(data, agora = new Date()) {
  if (data === iso(agora)) return 'Hoje';
  if (data === iso(diasDepois(1, agora))) return 'Amanhã';
  if (data === iso(diasDepois(-1, agora))) return 'Ontem';
  const d = new Date(`${data}T12:00`);
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
}

function esc(t) {
  return t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

const ICONES = {
  repete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
  editar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  excluir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>',
};

function itemHtml(r, agora) {
  const g = grupo(r, agora);
  const mostraData = g !== 'hoje' && g !== 'amanha';
  return `
    <li class="item${r.feito ? ' feito' : ''}" style="--cor: var(--${r.categoria}); --cor-texto: var(--${r.categoria}-texto)">
      <input type="checkbox" data-id="${r.id}" ${r.feito ? 'checked' : ''} aria-label="Feito: ${esc(r.titulo)}">
      <div class="info">
        <span class="titulo">${esc(r.titulo)}</span>
        <div class="meta">
          <span class="hora">${mostraData ? rotuloData(r.data, agora) + ', ' : ''}${r.hora}</span>
          <span class="categoria">${CATEGORIAS[r.categoria]}</span>
          ${REPETIR[r.repetir] ? `<span class="repete">${ICONES.repete}${REPETIR[r.repetir]}</span>` : ''}
        </div>
      </div>
      <div class="botoes">
        <button class="editar" data-id="${r.id}" aria-label="Editar ${esc(r.titulo)}">${ICONES.editar}<span>Editar</span></button>
        <button class="excluir" data-id="${r.id}" aria-label="Excluir ${esc(r.titulo)}">${ICONES.excluir}<span>Excluir</span></button>
      </div>
    </li>`;
}

function render() {
  const agora = new Date();
  const grupos = { atrasados: [], hoje: [], amanha: [], proximos: [], feitos: [] };
  lembretes
    .filter(r => filtro === 'todas' || r.categoria === filtro)
    .sort((a, b) => quando(a) - quando(b))
    .forEach(r => grupos[grupo(r, agora)].push(r));

  const secoes = { atrasados: '#atrasados', hoje: '#hoje-grupo', amanha: '#amanha', proximos: '#proximos', feitos: '#feitos' };
  for (const [nome, seletor] of Object.entries(secoes)) {
    const el = document.querySelector(seletor);
    el.hidden = grupos[nome].length === 0;
    el.querySelector('ul').innerHTML = grupos[nome].map(r => itemHtml(r, agora)).join('');
  }

  const n = grupos.atrasados.length;
  document.querySelector('#atrasados h2').textContent = n === 1 ? '1 lembrete atrasado' : `${n} lembretes atrasados`;
  document.querySelector('#feitos summary').textContent = `Feitos (${grupos.feitos.length})`;
  const vazio = document.querySelector('#vazio');
  vazio.hidden = Object.values(grupos).some(g => g.length);
  // com filtro, a lista vazia nao quer dizer que nao existe nenhum lembrete
  const comFiltro = filtro !== 'todas' && lembretes.length > 0;
  vazio.querySelector('span').textContent = comFiltro
    ? `Nenhum lembrete em ${CATEGORIAS[filtro]}.`
    : 'Nenhum lembrete por aqui. Use o botão Novo lembrete para criar o primeiro.';
  vazio.querySelector('button').hidden = !comFiltro;

  // o titulo da aba mostra quantos estao atrasados
  document.title = n ? `(${n}) Avisa Aí | Lembretes` : 'Avisa Aí | Lembretes';
}

// lembretes cujo horario chegou entre a ultima checagem e agora
function paraAvisar(lista, desde, ate) {
  return lista.filter(r => !r.feito && quando(r) > desde && quando(r) <= ate);
}

function achar(id) {
  return lembretes.find(r => r.id === id);
}

function caixasVisiveis() {
  return [...document.querySelectorAll('#lista input[type=checkbox]')].filter(c => c.checkVisibility());
}

function alternarFeito(id) {
  const r = achar(id);
  const pos = caixasVisiveis().findIndex(c => c.dataset.id === id);
  const antes = { data: r.data, feito: r.feito };
  const desfazer = () => {
    Object.assign(r, antes);
    salvar();
    render();
  };
  if (!r.feito && r.repetir !== 'nao') {
    // lembrete que repete pula pra proxima vez em vez de ir pros feitos
    r.data = iso(proximaOcorrencia(r));
    mostrarAviso(`Feito. Próximo: ${rotuloData(r.data).toLowerCase()} às ${r.hora}.`, desfazer);
  } else {
    r.feito = !r.feito;
    if (r.feito) mostrarAviso(`"${r.titulo}" feito.`, desfazer);
  }
  salvar();
  render();
  // o foco fica na lista, no item que ocupou o lugar
  const caixas = caixasVisiveis();
  caixas[Math.min(pos, caixas.length - 1)]?.focus();
}

function excluir(id) {
  const i = lembretes.findIndex(r => r.id === id);
  const [removido] = lembretes.splice(i, 1);
  salvar();
  render();
  mostrarAviso(`"${removido.titulo}" excluído.`, () => {
    lembretes.splice(i, 0, removido);
    salvar();
    render();
  }, true);
}

const aviso = document.querySelector('#aviso');
let timerAviso;

function esconderDepois() {
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => { aviso.hidden = true; }, 6000);
}

function mostrarAviso(texto, desfazer, focar = false) {
  const botao = aviso.querySelector('button');
  aviso.querySelector('span').textContent = texto;
  botao.hidden = !desfazer;
  botao.onclick = () => { desfazer(); aviso.hidden = true; };
  aviso.hidden = false;
  esconderDepois();
  // ao excluir o foco vai pro desfazer, assim quem usa teclado alcanca a tempo
  if (focar) botao.focus({ preventScroll: true });
}

// o aviso nao some enquanto o mouse ou o foco estiverem nele
aviso.addEventListener('mouseenter', () => clearTimeout(timerAviso));
aviso.addEventListener('focusin', () => clearTimeout(timerAviso));
aviso.addEventListener('mouseleave', esconderDepois);
aviso.addEventListener('focusout', esconderDepois);

const janela = document.querySelector('#janela');
const form = document.querySelector('#form');

function abrirForm(id) {
  editando = id ? achar(id) : null;
  form.reset();
  document.querySelector('#janela-titulo').textContent = editando ? 'Editar lembrete' : 'Novo lembrete';
  document.querySelector('#salvar').textContent = editando ? 'Salvar alterações' : 'Criar lembrete';
  if (editando) {
    form.titulo.value = editando.titulo;
    form.data.value = editando.data;
    form.hora.value = editando.hora;
    form.repetir.value = editando.repetir;
    form.categoria.value = editando.categoria;
  } else {
    // sugere a proxima hora cheia
    const d = new Date();
    d.setHours(d.getHours() + 1, 0);
    form.data.value = iso(d);
    form.hora.value = `${String(d.getHours()).padStart(2, '0')}:00`;
    form.categoria.value = filtro === 'todas' ? 'pessoal' : filtro;
  }
  marcarErro([form.titulo], '#erro-titulo', '');
  marcarErro([form.data, form.hora], '#erro-quando', '');
  contarTitulo();
  conferirPassado();
  janela.showModal();
}

// avisa, sem bloquear, quando a data escolhida ja passou
function conferirPassado() {
  const passou = form.data.value && form.hora.value && new Date(`${form.data.value}T${form.hora.value}`) < new Date();
  document.querySelector('#aviso-passado').hidden = !passou;
}

// cada problema aparece embaixo do proprio campo
function marcarErro(campos, alvo, msg) {
  document.querySelector(alvo).textContent = msg;
  campos.forEach(c => (msg && !c.value.trim() ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid')));
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const titulo = form.titulo.value.trim();
  marcarErro([form.titulo], '#erro-titulo', titulo ? '' : 'Escreva o que você quer lembrar.');
  marcarErro([form.data, form.hora], '#erro-quando', form.data.value && form.hora.value ? '' : 'Escolha a data e o horário.');
  const ruim = [form.titulo, form.data, form.hora].find(c => c.hasAttribute('aria-invalid'));
  if (ruim) {
    ruim.focus();
    return;
  }
  const dados = {
    titulo,
    data: form.data.value,
    hora: form.hora.value,
    repetir: form.repetir.value,
    categoria: form.categoria.value,
    // guarda o dia original pra repeticao mensal nao escorregar em meses curtos; editar sem mudar a data mantem o dia
    diaMes: editando && form.data.value === editando.data ? editando.diaMes : Number(form.data.value.slice(8)),
  };
  if (editando) {
    Object.assign(editando, dados);
  } else {
    lembretes.push({ id: String(Date.now()), feito: false, ...dados });
  }
  salvar();
  render();
  janela.close();
  mostrarAviso(editando ? 'Alterações salvas.' : `Lembrete criado para ${rotuloData(dados.data).toLowerCase()} às ${dados.hora}.`);
});

// perto do limite de 80 letras mostra a contagem, pra nada ser cortado sem aviso
function contarTitulo() {
  const n = form.titulo.value.length;
  const contador = document.querySelector('#contador-titulo');
  contador.hidden = n < 60;
  contador.textContent = `${n}/80`;
  contador.classList.toggle('cheio', n >= 80);
}

form.titulo.addEventListener('input', () => {
  marcarErro([form.titulo], '#erro-titulo', '');
  contarTitulo();
});
for (const campo of [form.data, form.hora]) {
  campo.addEventListener('input', () => {
    conferirPassado();
    if (form.data.value && form.hora.value) marcarErro([form.data, form.hora], '#erro-quando', '');
  });
}
document.querySelector('#cancelar').addEventListener('click', () => janela.close());
document.querySelector('#novo').addEventListener('click', () => abrirForm());

document.querySelector('#lista').addEventListener('change', e => {
  if (e.target.matches('input[type=checkbox]')) alternarFeito(e.target.dataset.id);
});

document.querySelector('#lista').addEventListener('click', e => {
  const botao = e.target.closest('button');
  if (!botao) return;
  if (botao.classList.contains('editar')) abrirForm(botao.dataset.id);
  if (botao.classList.contains('excluir')) excluir(botao.dataset.id);
});

function filtrar(nome) {
  filtro = nome;
  document.querySelectorAll('.filtros button').forEach(b => b.setAttribute('aria-pressed', b.dataset.filtro === nome));
  render();
}

document.querySelector('.filtros').addEventListener('click', e => {
  const botao = e.target.closest('button');
  if (botao) filtrar(botao.dataset.filtro);
});

document.querySelector('#ver-todos').addEventListener('click', () => filtrar('todas'));

// notificacao do navegador na hora do lembrete
const botaoAvisos = document.querySelector('#ativar-avisos');
let ultimaChecagem = new Date();

function mostrarBotaoAvisos() {
  const permissao = 'Notification' in window ? Notification.permission : 'denied';
  botaoAvisos.hidden = permissao !== 'default';
  document.querySelector('#avisos-bloqueados').hidden = permissao !== 'denied';
}

botaoAvisos.addEventListener('click', async () => {
  const resposta = await Notification.requestPermission();
  mostrarBotaoAvisos();
  if (resposta === 'granted') mostrarAviso('Pronto. O Avisa Aí vai avisar na hora de cada lembrete enquanto estiver aberto.');
});

function checar() {
  const agora = new Date();
  const chegou = paraAvisar(lembretes, ultimaChecagem, agora);
  // dentro da home (iframe) nao notifica, senao o aviso sai repetido
  if (window === top && 'Notification' in window && Notification.permission === 'granted') {
    chegou.forEach(r => new Notification('Avisa Aí', { body: `${r.titulo} (${r.hora})` }));
  }
  // aviso na tela tambem, pra quem nao liberou a notificacao
  if (chegou.length) {
    const mais = chegou.length - 1;
    mostrarAviso(`Está na hora: ${chegou[0].titulo}${mais ? ` e mais ${mais} ${mais === 1 ? 'lembrete' : 'lembretes'}` : ''}.`);
  }
  // so redesenha quando algo muda de grupo, pra nao tirar o foco de quem usa teclado
  const virouDia = iso(agora) !== iso(ultimaChecagem);
  ultimaChecagem = agora;
  if (chegou.length || virouDia) render();
}

// lembrete salvo em outra aba entra aqui, senao esta aba salvaria a lista velha por cima
window.addEventListener('storage', e => {
  if (e.key !== CHAVE) return;
  lembretes = carregar();
  editando = editando && achar(editando.id);
  render();
});

document.querySelector('#hoje').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
render();
salvar();
mostrarBotaoAvisos();
// atualiza os atrasados e manda os avisos com o passar do tempo
setInterval(checar, 30000);

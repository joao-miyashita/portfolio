const PRODUTOS = [
  { id: 'bem-casado', nome: 'Bem-casado tradicional', desc: 'Pão de ló macio com doce de leite, embrulhado em papel crepom e fita de cetim.', preco: 4.5, unidade: 'unidade', sufixo: 'a unidade', foto: 'img/bem-casado.jpg', sugestao: 50 },
  { id: 'brigadeiro', nome: 'Brigadeiro gourmet', desc: 'Chocolate meio amargo e granulado belga. Vai em forminha de papel.', preco: 3, unidade: 'unidade', sufixo: 'a unidade', foto: 'img/brigadeiro.jpg', sugestao: 50 },
  { id: 'bolo-cenoura', nome: 'Bolo de cenoura com chocolate', desc: 'Massa fofinha e cobertura de brigadeiro mole. Forma de 22 cm.', preco: 48, unidade: 'bolo', sufixo: 'o bolo', foto: 'img/bolo-cenoura.jpg', sugestao: 1 },
  { id: 'torta-limao', nome: 'Torta de limão', desc: 'Base crocante, creme de limão siciliano e merengue maçaricado. Rende 10 fatias.', preco: 62, unidade: 'torta', sufixo: 'a torta', foto: 'img/torta-limao.jpg', sugestao: 1 },
  { id: 'brownie', nome: 'Brownie', desc: 'Chocolate 70% com casquinha por cima e miolo úmido.', preco: 9, unidade: 'unidade', sufixo: 'a unidade', foto: 'img/brownie.jpg', sugestao: 12 },
  { id: 'bolo-morango', nome: 'Bolo de morango com chantilly', desc: 'Pão de ló, creme de baunilha e morangos frescos. 1,5 kg, serve 15 pessoas.', preco: 120, unidade: 'bolo', sufixo: 'o bolo', foto: 'img/bolo-morango.jpg', sugestao: 1 },
];

// horario por dia da semana, 0 e domingo; null e fechado
const HORARIOS = [[9, 13], null, [9, 19], [9, 19], [9, 19], [9, 19], [9, 17]];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ANTECEDENCIA = 2;

const real = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function iso(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// diz se a loja esta aberta e quando fecha ou abre de novo
function statusLoja(agora = new Date()) {
  const hora = agora.getHours() + agora.getMinutes() / 60;
  const hoje = HORARIOS[agora.getDay()];
  if (hoje && hora >= hoje[0] && hora < hoje[1]) {
    return { aberto: true, texto: `Aberto agora. Fecha às ${hoje[1]}h` };
  }
  if (hoje && hora < hoje[0]) {
    return { aberto: false, texto: `Fechado agora. Abre hoje às ${hoje[0]}h` };
  }
  for (let i = 1; i <= 7; i++) {
    const dia = (agora.getDay() + i) % 7;
    if (HORARIOS[dia]) {
      const quando = i === 1 ? 'amanhã' : DIAS[dia];
      return { aberto: false, texto: `Fechado agora. Abre ${quando} às ${HORARIOS[dia][0]}h` };
    }
  }
}

function plural(qtd, unidade) {
  return `${qtd} ${unidade}${qtd > 1 ? 's' : ''}`;
}

// valida a data de retirada e devolve a mensagem de erro, ou vazio se estiver ok
function erroData(valor, agora = new Date()) {
  if (!valor) return 'Escolha a data de retirada.';
  const d = new Date(`${valor}T12:00`);
  const minimo = new Date(agora);
  minimo.setDate(minimo.getDate() + ANTECEDENCIA);
  if (valor < iso(minimo)) return `Encomendas precisam de ${ANTECEDENCIA} dias de antecedência. Escolha a partir de ${minimo.toLocaleDateString('pt-BR')}.`;
  if (!HORARIOS[d.getDay()]) return 'Não abrimos às segundas. Escolha outro dia.';
  return '';
}

function montarMensagem(dados) {
  const p = PRODUTOS.find(x => x.id === dados.produto);
  const qtd = Number(dados.quantidade) || 0;
  // data recusada fica de fora da mensagem
  const data = dados.data && !erroData(dados.data) ? new Date(`${dados.data}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) : '...';
  const linhas = [
    'Olá! Quero fazer uma encomenda na Confeitaria Bem Casado.',
    '',
    `*Produto:* ${p.nome}`,
    `*Quantidade:* ${qtd ? plural(qtd, p.unidade) : '...'}`,
    `*Valor estimado:* ${real(p.preco * qtd)}`,
    `*Retirada:* ${data}`,
    `*Nome:* ${dados.nome.trim() || '...'}`,
  ];
  if (dados.obs.trim()) linhas.push('', `*Observações:* ${dados.obs.trim()}`);
  return linhas.join('\n');
}

const form = document.querySelector('#form');

function lerForm() {
  return {
    produto: form.produto.value,
    quantidade: form.quantidade.value,
    data: form.data.value,
    nome: form.nome.value,
    obs: form.obs.value,
  };
}

// negrito do whatsapp aparece em negrito na tela
function comNegrito(texto) {
  return texto
    .replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
    .replace(/\*(.+?)\*/g, '<strong>$1</strong>');
}

function atualizarPrevia() {
  document.querySelector('#mensagem').innerHTML = comNegrito(montarMensagem(lerForm()));
}

// cada problema aparece embaixo do proprio campo
function mostrarErro(campo, msg) {
  const el = document.querySelector(`#erro-${campo.name}`);
  el.textContent = msg;
  if (msg) campo.setAttribute('aria-invalid', 'true');
  else campo.removeAttribute('aria-invalid');
}

function validar() {
  const qtd = Number(form.quantidade.value);
  const problemas = [
    [form.quantidade, !Number.isInteger(qtd) || qtd < 1 || qtd > 500 ? 'Informe uma quantidade entre 1 e 500.' : ''],
    [form.data, erroData(form.data.value)],
    [form.nome, form.nome.value.trim() ? '' : 'Informe seu nome para a gente separar a encomenda.'],
  ];
  problemas.forEach(([campo, msg]) => mostrarErro(campo, msg));
  return problemas.find(([, msg]) => msg)?.[0];
}

form.addEventListener('input', e => {
  atualizarPrevia();
  if (e.target.name in { quantidade: 1, nome: 1 }) mostrarErro(e.target, '');
});

// a data ja e conferida quando a pessoa escolhe, sem esperar o envio
form.data.addEventListener('change', () => mostrarErro(form.data, erroData(form.data.value)));

const janela = document.querySelector('#janela-envio');

form.addEventListener('submit', e => {
  e.preventDefault();
  const campo = validar();
  if (campo) {
    campo.focus();
    return;
  }
  const texto = montarMensagem(lerForm());
  const caixa = document.querySelector('#envio-texto');
  caixa.innerHTML = comNegrito(texto);
  caixa.dataset.texto = texto;
  // sem numero no link, o whatsapp abre e a pessoa escolhe o contato
  document.querySelector('#abrir-whats').href = `https://wa.me/?text=${encodeURIComponent(texto)}`;
  document.querySelector('#copiado').textContent = '';
  document.querySelector('#copiado').classList.remove('erro');
  janela.showModal();
});

document.querySelector('#copiar').addEventListener('click', async () => {
  const aviso = document.querySelector('#copiado');
  try {
    await navigator.clipboard.writeText(document.querySelector('#envio-texto').dataset.texto);
    aviso.textContent = 'Mensagem copiada.';
    aviso.classList.remove('erro');
  } catch {
    aviso.textContent = 'Não deu para copiar automaticamente. Selecione o texto acima e copie.';
    aviso.classList.add('erro');
  }
});

document.querySelector('#fechar-envio').addEventListener('click', () => janela.close());

// cada produto sugere uma quantidade; o que a pessoa digitou fica
function sugerirQuantidade() {
  const sugestao = PRODUTOS.find(p => p.id === form.produto.value).sugestao;
  if (form.quantidade.value === form.quantidade.dataset.sugestao) form.quantidade.value = sugestao;
  form.quantidade.dataset.sugestao = sugestao;
  atualizarPrevia();
}

form.produto.addEventListener('change', sugerirQuantidade);

function escolherProduto(id) {
  form.produto.value = id;
  sugerirQuantidade();
  document.querySelector('#encomenda').scrollIntoView({ behavior: 'smooth' });
  form.quantidade.focus({ preventScroll: true });
}

// monta cardapio e a lista do formulario
document.querySelector('#produtos').innerHTML = PRODUTOS.map(p => `
  <li class="produto">
    <img src="${p.foto}" alt="${p.nome}" width="800" height="600" loading="lazy">
    <div class="produto-texto">
      <h3>${p.nome}</h3>
      <p>${p.desc}</p>
      <div class="produto-rodape">
        <span class="preco">${real(p.preco)} <small>${p.sufixo}</small></span>
        <button type="button" data-id="${p.id}" aria-label="Encomendar ${p.nome}">Encomendar</button>
      </div>
    </div>
  </li>`).join('');

document.querySelector('#produtos').addEventListener('click', e => {
  if (e.target.dataset.id) escolherProduto(e.target.dataset.id);
});

form.produto.innerHTML = PRODUTOS.map(p => `<option value="${p.id}">${p.nome} (${real(p.preco)})</option>`).join('');
form.quantidade.dataset.sugestao = form.quantidade.value;
sugerirQuantidade();

// data minima de retirada
const minimo = new Date();
minimo.setDate(minimo.getDate() + ANTECEDENCIA);
form.data.min = iso(minimo);
// a regra da data aparece antes da pessoa errar
document.querySelector('#dica-data').textContent = `A partir de ${minimo.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}. Fechado às segundas.`;

// tabela de horarios com o dia de hoje destacado
document.querySelector('#tabela-horarios').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `
  <tr${d === new Date().getDay() ? ' class="hoje"' : ''}>
    <th scope="row">${DIAS[d][0].toUpperCase() + DIAS[d].slice(1)}</th>
    <td>${HORARIOS[d] ? `${HORARIOS[d][0]}h às ${HORARIOS[d][1]}h` : 'Fechado'}</td>
  </tr>`).join('');

function mostrarStatus() {
  const s = statusLoja();
  const el = document.querySelector('#status');
  // so troca o texto quando o status muda, pra nao repetir no leitor de tela
  if (el.textContent === s.texto) return;
  el.textContent = s.texto;
  el.classList.toggle('fechado', !s.aberto);
}

mostrarStatus();
setInterval(mostrarStatus, 60000);
atualizarPrevia();

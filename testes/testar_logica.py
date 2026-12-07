# testa as regras dos 3 projetos direto no navegador
# rodar com: python testes/testar_logica.py
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent

TESTES = {
    'index.html': """
        (async () => {
            // contato copia a mensagem pronta, ou explica como copiar se o navegador bloquear
            document.querySelector('#copiar').click();
            await new Promise(r => setTimeout(r, 300));
            return [
                ['mensagem pronta', document.querySelector('#mensagem-pronta').textContent.startsWith('Olá, João!')],
                ['copiar responde', document.querySelector('#copiado').textContent !== ''],
                ['link contato', document.querySelector('.cabecalho a[href="#contato"]') !== null && document.querySelector('#contato') !== null],
            ];
        })()
    """,
    'avisa-ai/index.html': """
        const r = (data, hora, repetir, extra = {}) => ({ data, hora, repetir, feito: false, ...extra });
        const ok = [];
        // diario atrasado pula pra proxima vez depois de agora
        ok.push(['diario', iso(proximaOcorrencia(r('2026-12-06', '08:00', 'dia'), new Date('2026-12-07T09:00'))) === '2026-12-08']);
        ok.push(['diario antes da hora', iso(proximaOcorrencia(r('2026-12-07', '20:00', 'dia'), new Date('2026-12-07T09:00'))) === '2026-12-08']);
        ok.push(['semanal', iso(proximaOcorrencia(r('2026-12-07', '10:00', 'semana'), new Date('2026-12-07T09:00'))) === '2026-12-14']);
        // mensal no dia 31 cai no ultimo dia de fevereiro e volta pro 31 em marco
        ok.push(['mensal 31 jan', iso(proximaOcorrencia(r('2027-01-31', '09:00', 'mes', { diaMes: 31 }), new Date('2027-01-31T10:00'))) === '2027-02-28']);
        ok.push(['mensal volta pro 31', iso(proximaOcorrencia(r('2027-02-28', '09:00', 'mes', { diaMes: 31 }), new Date('2027-02-28T10:00'))) === '2027-03-31']);
        ok.push(['mensal virada de ano', iso(proximaOcorrencia(r('2026-12-15', '09:00', 'mes'), new Date('2026-12-15T10:00'))) === '2027-01-15']);
        ok.push(['atrasado', estaAtrasado(r('2026-12-07', '08:00', 'nao'), new Date('2026-12-07T08:01'))]);
        ok.push(['feito nao atrasa', !estaAtrasado(r('2026-12-01', '08:00', 'nao', { feito: true }), new Date('2026-12-07T08:01'))]);
        ok.push(['grupo hoje', grupo(r('2026-12-07', '20:00', 'nao'), new Date('2026-12-07T09:00')) === 'hoje']);
        ok.push(['grupo amanha', grupo(r('2026-12-08', '08:00', 'nao'), new Date('2026-12-07T09:00')) === 'amanha']);
        ok.push(['escapa html', esc('<b>"x"</b>') === '&lt;b&gt;&quot;x&quot;&lt;/b&gt;']);
        // avisa so o que chegou na hora desde a ultima checagem, sem os feitos
        const lista = [r('2026-12-07', '10:00', 'nao', { titulo: 'a' }), r('2026-12-07', '10:01', 'nao', { titulo: 'b', feito: true }), r('2026-12-07', '09:00', 'nao', { titulo: 'c' })];
        const avisar = paraAvisar(lista, new Date('2026-12-07T09:59:40'), new Date('2026-12-07T10:01:10'));
        ok.push(['avisa na hora', avisar.length === 1 && avisar[0].titulo === 'a']);
        // aviso na tela quando o lembrete chega, mesmo sem notificacao do navegador
        const devido = { id: 't9', titulo: 'Ligar pro contador', data: iso(new Date()), hora: '00:00', repetir: 'nao', categoria: 'trabalho', feito: false };
        lembretes.push(devido);
        ultimaChecagem = new Date(quando(devido) - 1000);
        checar();
        ok.push(['aviso na tela na hora', document.querySelector('#aviso span').textContent.startsWith('Está na hora:')]);
        lembretes.splice(lembretes.indexOf(devido), 1);
        // notificacao bloqueada aparece explicada
        Object.defineProperty(Notification, 'permission', { get: () => 'denied', configurable: true });
        mostrarBotaoAvisos();
        ok.push(['explica aviso bloqueado', !document.querySelector('#avisos-bloqueados').hidden]);
        // titulo vazio mostra erro embaixo do campo
        abrirForm();
        form.titulo.value = '';
        form.requestSubmit();
        ok.push(['erro do titulo no campo', document.querySelector('#erro-titulo').textContent !== '' && form.titulo.getAttribute('aria-invalid') === 'true' && document.activeElement === form.titulo]);
        // lembrete criado diz pra quando ficou
        form.titulo.value = 'Teste criado';
        form.data.value = iso(diasDepois(1));
        form.hora.value = '10:00';
        form.requestSubmit();
        ok.push(['diz quando ficou', document.querySelector('#aviso span').textContent === 'Lembrete criado para amanhã às 10:00.']);
        lembretes = lembretes.filter(x => x.titulo !== 'Teste criado');
        render();
        // marcar feito deixa o foco na lista
        document.querySelector('#lista input[type=checkbox]').click();
        ok.push(['foco fica na lista', document.activeElement.matches('#lista input[type=checkbox]')]);
        // checagem sem lembrete novo nao redesenha a lista nem tira o foco
        const editar = document.querySelector('#lista .editar');
        editar.focus();
        ultimaChecagem = new Date();
        checar();
        ok.push(['checagem mantem o foco', document.activeElement === editar]);
        // lembrete salvo em outra aba entra nesta, senao seria apagado no proximo salvar
        const deOutraAba = { id: 'outra-aba', titulo: 'Da outra aba', data: iso(diasDepois(1)), hora: '10:00', repetir: 'nao', categoria: 'casa', feito: false };
        localStorage.setItem(CHAVE, JSON.stringify([...lembretes, deOutraAba]));
        window.dispatchEvent(new StorageEvent('storage', { key: CHAVE }));
        ok.push(['outra aba aparece', lembretes.some(x => x.id === 'outra-aba') && document.querySelector('[data-id="outra-aba"]') !== null]);
        // editar so o titulo de um mensal do dia 31 que caiu em fevereiro nao muda o dia da repeticao
        lembretes.push({ id: 'aluguel', titulo: 'Aluguel', data: '2027-02-28', hora: '09:00', repetir: 'mes', categoria: 'contas', feito: false, diaMes: 31 });
        abrirForm('aluguel');
        form.titulo.value = 'Aluguel do apartamento';
        form.requestSubmit();
        ok.push(['editar mantem o dia do mes', achar('aluguel').diaMes === 31]);
        lembretes = lembretes.filter(x => x.id !== 'aluguel');
        // titulo perto do limite mostra quanto falta
        abrirForm();
        form.titulo.value = 'x'.repeat(70);
        form.titulo.dispatchEvent(new Event('input'));
        const contador = document.querySelector('#contador-titulo');
        ok.push(['contador perto do limite', !contador.hidden && contador.textContent === '70/80']);
        form.titulo.value = 'curto';
        form.titulo.dispatchEvent(new Event('input'));
        ok.push(['contador some longe do limite', contador.hidden]);
        janela.close();
        ok;
    """,
    'confeitaria-bem-casado/index.html': """
        const ok = [];
        // 2026-12-07 e segunda
        ok.push(['segunda fechado', statusLoja(new Date('2026-12-07T10:00')).texto === 'Fechado agora. Abre amanhã às 9h']);
        ok.push(['terca aberto', statusLoja(new Date('2026-12-08T10:00')).texto === 'Aberto agora. Fecha às 19h']);
        ok.push(['terca cedo', statusLoja(new Date('2026-12-08T08:30')).texto === 'Fechado agora. Abre hoje às 9h']);
        ok.push(['fecha na hora exata', !statusLoja(new Date('2026-12-08T19:00')).aberto]);
        ok.push(['sabado a noite', statusLoja(new Date('2026-12-12T18:00')).texto === 'Fechado agora. Abre amanhã às 9h']);
        ok.push(['domingo a tarde pula segunda', statusLoja(new Date('2026-12-13T14:00')).texto === 'Fechado agora. Abre terça às 9h']);
        const agora = new Date('2026-12-07T10:00');
        ok.push(['data vazia', erroData('', agora) !== '']);
        ok.push(['pouca antecedencia', erroData('2026-12-08', agora).includes('antecedência')]);
        ok.push(['segunda fechada', erroData('2026-12-14', agora).includes('segundas')]);
        ok.push(['data valida', erroData('2026-12-09', agora) === '']);
        const msg = montarMensagem({ produto: 'brigadeiro', quantidade: '100', data: '2026-12-12', nome: ' Ana ', obs: '' });
        ok.push(['mensagem valor', /R\\$\\s300,00/.test(msg)]);
        ok.push(['mensagem plural', msg.includes('100 unidades')]);
        ok.push(['mensagem sem obs', !msg.includes('Observações')]);
        ok.push(['mensagem nome limpo', msg.includes('*Nome:* Ana')]);
        // data recusada nao aparece na previa como se valesse
        const msgPassada = montarMensagem({ produto: 'brigadeiro', quantidade: '10', data: '2026-12-07', nome: 'Ana', obs: '' });
        ok.push(['previa sem data recusada', msgPassada.includes('*Retirada:* ...')]);
        // cada produto sugere uma quantidade, sem apagar o que a pessoa digitou
        const trocar = id => { form.produto.value = id; form.produto.dispatchEvent(new Event('change', { bubbles: true })); };
        trocar('bolo-cenoura');
        ok.push(['bolo sugere 1', form.quantidade.value === '1']);
        trocar('brigadeiro');
        ok.push(['brigadeiro sugere 50', form.quantidade.value === '50']);
        form.quantidade.value = '80';
        trocar('bem-casado');
        ok.push(['quantidade digitada fica', form.quantidade.value === '80']);
        // falha ao copiar nao aparece com cor de sucesso
        (async () => {
            document.querySelector('#envio-texto').dataset.texto = 'x';
            if (navigator.clipboard) navigator.clipboard.writeText = () => Promise.reject(new Error('sem permissao'));
            document.querySelector('#copiar').click();
            await new Promise(r => setTimeout(r, 50));
            ok.push(['falha ao copiar em cor de erro', document.querySelector('#copiado').classList.contains('erro')]);
            return ok;
        })();
    """,
    'agenda-esquina-21/index.html': """
        const ok = [];
        const ag = [
            { data: '2026-12-08', hora: '13:00', servico: 'luzes' },
            { data: '2026-12-08', hora: '10:00', servico: 'corte' },
        ];
        const estado = (lista, h) => lista.find(x => x.hora === h)?.estado;
        const longe = new Date('2026-12-01T10:00');
        const h60 = horariosDoDia('2026-12-08', ag, 60, longe);
        ok.push(['segunda fechada', horariosDoDia('2026-12-07', ag, 30, longe).length === 0]);
        ok.push(['luzes ocupa 90 min', ['13:00', '13:30', '14:00'].every(h => estado(h60, h) === 'ocupado') && estado(h60, '14:30') === 'livre']);
        ok.push(['60 min nao cabe antes de ocupado', estado(h60, '09:30') === 'indisponivel']);
        ok.push(['nao invade almoco', estado(h60, '11:30') === 'indisponivel' && !h60.some(x => x.hora === '12:00')]);
        ok.push(['nao passa do fechamento', estado(h60, '18:30') === 'indisponivel' && estado(h60, '18:00') === 'livre']);
        const h30 = horariosDoDia('2026-12-08', ag, 30, new Date('2026-12-08T10:40'));
        ok.push(['horario que ja passou', estado(h30, '10:30') === 'indisponivel' && estado(h30, '11:00') === 'livre']);
        ok.push(['sabado abre as 8', horariosDoDia('2026-12-12', [], 30, longe)[0].hora === '08:00']);
        ok.push(['proximos dias pula domingo e segunda', proximosDias(3, new Date('2026-12-12T10:00')).join() === '2026-12-12,2026-12-15,2026-12-16']);
        ok.push(['telefone celular', formatarTelefone('11912345678') === '(11) 91234-5678']);
        ok.push(['telefone fixo', formatarTelefone('1131234567') === '(11) 3123-4567']);
        ok.push(['telefone limpa letras e corta', formatarTelefone('(11) 9a1234-56789999') === '(11) 91234-5678']);
        ok.push(['telefone vazio', formatarTelefone('') === '']);
        ok.push(['vagas no dia', vagasNoDia('2026-12-08', ag, 60, longe) === h60.filter(x => x.estado === 'livre').length]);
        ok.push(['exemplos sem conflito', exemplos().every((a, i, l) => {
            const ini = minutos(a.hora), fim = ini + servico(a.servico).duracao;
            return l.every((b, j) => j === i || b.data !== a.data || minutos(b.hora) >= fim || minutos(b.hora) + servico(b.servico).duracao <= ini);
        })]);
        // dia lotado nao pode ser escolhido
        const vagasReal = vagasNoDia;
        vagasNoDia = () => 0;
        escolha.servico = 'corte';
        renderDias();
        ok.push(['dia lotado desabilitado', [...form.querySelectorAll('input[name=data]')].every(i => i.disabled)]);
        vagasNoDia = vagasReal;
        renderDias();
        // erro aparece no campo e leva o foco ate ele
        Object.assign(escolha, { servico: null, data: null, hora: null });
        form.requestSubmit();
        ok.push(['foco no passo que falta', document.activeElement === form.servico[0]]);
        Object.assign(escolha, { servico: 'corte', data: proximosDias(1)[0], hora: '09:00' });
        form.nome.value = '';
        form.requestSubmit();
        ok.push(['erro do nome no campo', document.activeElement === form.nome && form.nome.getAttribute('aria-invalid') === 'true' && document.querySelector('#erro-nome').textContent !== '']);
        form.nome.value = 'Ana';
        form.telefone.value = '11';
        form.requestSubmit();
        ok.push(['erro do telefone no campo', document.activeElement === form.telefone && document.querySelector('#erro-telefone').textContent !== '']);
        // desmarcar na confirmacao tira da agenda e desfazer devolve
        const diaLivre = proximosDias(10).find(d => vagasNoDia(d, agendamentos, 30));
        Object.assign(escolha, { servico: 'corte', data: diaLivre, hora: horariosDoDia(diaLivre, agendamentos, 30).find(h => h.estado === 'livre').hora });
        form.nome.value = 'Teste Desmarca';
        form.telefone.value = '(11) 91234-5678';
        form.requestSubmit();
        const naAgenda = () => carregar().some(a => a.nome === 'Teste Desmarca');
        const marcou = naAgenda();
        document.querySelector('#desmarcar').click();
        const saiu = !naAgenda() && document.querySelector('#confirmado h1').textContent === 'Horário desmarcado';
        document.querySelector('#refazer').click();
        ok.push(['desmarcar tira e desfazer devolve', marcou && saiu && naAgenda() && document.querySelector('#confirmado h1').textContent === 'Agendamento confirmado']);
        salvar(carregar().filter(a => a.nome !== 'Teste Desmarca'));
        ok;
    """,
    'agenda-esquina-21/painel.html': """
        const ok = [];
        const novo = (id, data, hora) => ({ id, data, hora, servico: 'corte', nome: 'Teste ' + id, telefone: '', status: 'agendado' });
        const futuro = proximosDias(1, diasDepois(30))[0];
        const passado = proximosDias(1, diasDepois(-30))[0];
        agendamentos.push(novo('f1', futuro, '10:00'), novo('p1', passado, '10:00'), novo('p2', passado, '11:00'));
        // horario que ainda nao chegou nao pode ser marcado como atendido ou falta
        irPara(futuro);
        // horario que ainda nao chegou mostra quando libera, sem botao apagado
        const linhaFutura = document.querySelector('.cancelar[data-id="f1"]').closest('li');
        ok.push(['futuro nao marca', !linhaFutura.querySelector('.marcar') && linhaFutura.querySelector('.libera').textContent === 'Libera às 10:00']);
        ok.push(['botao hoje fora de hoje', !document.querySelector('#hoje').hidden]);
        irPara(passado);
        ok.push(['passado marca', [...document.querySelectorAll('.marcar[data-id="p1"]')].every(b => !b.disabled)]);
        // por servico so lista o que teve atendimento no dia
        ok.push(['servico sem atendimento some', [...document.querySelectorAll('#por-servico li')].map(li => li.firstElementChild.textContent).join() === 'Corte']);
        irPara(proximosDias(1, diasDepois(60))[0]);
        ok.push(['dia vazio avisa', document.querySelector('#por-servico .vazio') !== null]);
        irPara(passado);
        // clique duplo em cancelar nao cancela a linha de baixo
        const antes = agendamentos.length;
        document.querySelector('.cancelar[data-id="p1"]').click();
        document.querySelector('.cancelar').click();
        ok.push(['clique duplo cancela um so', agendamentos.length === antes - 1]);
        // horario travado destrava sozinho quando a hora chega
        const daqui = new Date(Date.now() + 120000);
        const diaTrava = iso(daqui);
        agendamentos.push(novo('t1', diaTrava, hhmm(daqui.getHours() * 60 + daqui.getMinutes())));
        const pedidos = [];
        const original = window.setTimeout;
        window.setTimeout = (f, ms) => { pedidos.push([f, ms]); return 0; };
        irPara(diaTrava);
        window.setTimeout = original;
        ok.push(['destrava na hora', pedidos.some(([f, ms]) => f === render && ms > 0 && ms <= 120000)]);
        // exemplos velhos sao trocados, o agendamento da pessoa fica
        const guardado = localStorage.getItem(CHAVE);
        localStorage.setItem(CHAVE, JSON.stringify([
            { id: 'ex0', data: '2020-01-07', hora: '10:00', servico: 'corte', nome: 'Velho', telefone: '', status: 'atendido' },
            { id: '123', data: '2020-01-07', hora: '11:00', servico: 'corte', nome: 'Meu', telefone: '', status: 'agendado' },
        ]));
        const recarregado = carregar();
        localStorage.setItem(CHAVE, guardado);
        ok.push(['exemplos velhos renovam', recarregado.some(a => a.id.startsWith('ex') && a.data >= iso(new Date())) && recarregado.some(a => a.id === '123') && !recarregado.some(a => a.nome === 'Velho')]);
        ok;
    """,
    'agenda-esquina-21/painel.html?vitrine': """
        // previa da home: dia fechado mostra o ultimo dia que abriu
        const hoje = iso(new Date());
        expediente(hoje)
            ? [['vitrine em dia aberto mostra hoje', dia === hoje]]
            : [['vitrine mostra o ultimo dia aberto', dia < hoje && !!expediente(dia) && !expediente(iso(diasDepois(1, new Date(`${dia}T12:00`))))]];
    """,
    'agenda-esquina-21/painel.html?id=teste1': """
        // link da confirmacao destaca o horario recem agendado
        agendamentos.push({ id: 'teste1', data: dia, hora: '10:00', servico: 'corte', nome: 'Teste', telefone: '', status: 'agendado' });
        render();
        [
            ['destaca o recem agendado', document.querySelectorAll('.recente').length === 1 && document.querySelector('.recente [data-id="teste1"]') !== null],
            ['etiqueta novo', document.querySelector('.recente .tag-novo')?.textContent === 'Novo'],
        ];
    """,
}

falhas = 0
with sync_playwright() as p:
    navegador = p.chromium.launch()
    pagina = navegador.new_page()
    for arquivo, codigo in TESTES.items():
        # pagina com parametros na url, como painel.html?vitrine
        caminho, _, busca = arquivo.partition('?')
        pagina.goto((RAIZ / caminho).as_uri() + ('?' + busca if busca else ''))
        try:
            resultados = pagina.evaluate(codigo)
        except Exception as erro:
            # erro de script conta como falha do arquivo inteiro
            print('FALHA ' + arquivo + ': ' + str(erro).splitlines()[0])
            falhas += 1
            continue
        for nome, passou in resultados:
            print(('ok    ' if passou else 'FALHA ') + arquivo + ': ' + nome)
            falhas += not passou
    navegador.close()

print(f'\n{falhas} falha(s)')
raise SystemExit(1 if falhas else 0)

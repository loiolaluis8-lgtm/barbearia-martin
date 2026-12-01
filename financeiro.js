
import { supabase } from './supabase.js';

const moeda = valor =>
    Number(valor || 0).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });

function hoje() {

    return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());

}

function deslocarData(data, dias) {

    const d = new Date(data + 'T12:00:00Z');

    d.setUTCDate(d.getUTCDate() + dias);

    return d.toISOString().slice(0, 10);

}

export function periodoFinanceiro(tipo) {

    const data = hoje();

    const ano = data.slice(0, 4);
    const mes = data.slice(0, 7);

    if (tipo === 'hoje') {

        return {
            inicio: data,
            fim: data
        };

    }

    if (tipo === 'semana') {

        const dia = new Date(
            data + 'T12:00:00Z'
        ).getUTCDay();

        const diferenca = (dia + 6) % 7;

        const inicio = deslocarData(
            data,
            -diferenca
        );

        return {
            inicio,
            fim: deslocarData(inicio, 6)
        };

    }

    if (tipo === 'ano') {

        return {
            inicio: ano + '-01-01',
            fim: ano + '-12-31'
        };

    }

    const ultimoDia = new Date(
        Date.UTC(
            Number(ano),
            Number(data.slice(5, 7)),
            0
        )
    ).getUTCDate();

    return {
        inicio: mes + '-01',
        fim: mes + '-' +
            String(ultimoDia).padStart(2, '0')
    };

}

async function buscarAtendimentos(inicio, fim) {

    if (!inicio || !fim || inicio > fim) {

        throw new Error(
            'Selecione um período válido.'
        );

    }

    const registros = [];

    for (let i = 0; ; i += 500) {

        const { data, error } = await supabase
            .from('agendamentos')
            .select(
                'id, cliente_id, servico_id, data, preco, status'
            )
            .eq('status', 'concluido')
            .gte('data', inicio)
            .lte('data', fim)
            .order('data')
            .order('id')
            .range(i, i + 499);

        if (error) throw error;

        registros.push(...(data || []));

        if (!data || data.length < 500) {

            break;

        }

    }

    return registros;

}

async function buscarServicos() {

    const registros = [];

    for (let i = 0; ; i += 500) {

        const { data, error } = await supabase
            .from('servicos')
            .select('id, nome')
            .order('id')
            .range(i, i + 499);

        if (error) throw error;

        registros.push(...(data || []));

        if (!data || data.length < 500) {

            break;

        }

    }

    return registros;

}

export async function gerarRelatorio(inicio, fim) {

    const [atendimentos, servicos] =
        await Promise.all([

            buscarAtendimentos(inicio, fim),

            buscarServicos()

        ]);

    let faturamento = 0;

    const porDia = new Map();

    const porServico = new Map();

    const clientes = new Set();

    const nomes = new Map(
        servicos.map(s => [
            String(s.id),
            s.nome
        ])
    );

    for (const atendimento of atendimentos) {

        const valor = Number(
            atendimento.preco || 0
        );

        faturamento += valor;

        if (atendimento.cliente_id != null) {

            clientes.add(
                atendimento.cliente_id
            );

        }

        const dia = atendimento.data;

        const registroDia = porDia.get(dia) || {

            data: dia,
            quantidade: 0,
            valor: 0

        };

        registroDia.quantidade++;

        registroDia.valor += valor;

        porDia.set(dia, registroDia);

        const id = String(
            atendimento.servico_id
        );

        const registroServico =
            porServico.get(id) || {

                nome: nomes.get(id) ||
                    'Serviço não identificado',

                quantidade: 0,

                valor: 0

            };

        registroServico.quantidade++;

        registroServico.valor += valor;

        porServico.set(id, registroServico);

    }

    const quantidade = atendimentos.length;

    const ticketMedio = quantidade
        ? faturamento / quantidade
        : 0;

    return {

        inicio,

        fim,

        faturamento,

        quantidade,

        clientes: clientes.size,

        ticketMedio,

        dias: Array.from(
            porDia.values()
        ).sort(
            (a, b) =>
                a.data.localeCompare(b.data)
        ),

        servicos: Array.from(
            porServico.values()
        ).sort(
            (a, b) =>
                b.quantidade - a.quantidade
        )

    };

}

function campoCSV(valor) {

    let texto = String(valor ?? '');

    if (/^[\s]*[=+\-@]/.test(texto)) {

        texto = "'" + texto;

    }

    return '"' +
        texto.replace(/"/g, '""') +
        '"';

}

export function exportarRelatorio(relatorio) {

    const linhas = [

        ['RELATÓRIO FINANCEIRO'],

        ['Início', relatorio.inicio],

        ['Fim', relatorio.fim],

        ['Faturamento',
            moeda(relatorio.faturamento)],

        ['Atendimentos',
            relatorio.quantidade],

        ['Clientes',
            relatorio.clientes],

        ['Ticket médio',
            moeda(relatorio.ticketMedio)],

        [],

        ['Data', 'Atendimentos', 'Faturamento']

    ];

    for (const dia of relatorio.dias) {

        linhas.push([

            dia.data.split('-').reverse().join('/'),

            dia.quantidade,

            moeda(dia.valor)

        ]);

    }

    linhas.push([]);

    linhas.push([

        'Serviço',

        'Quantidade',

        'Faturamento'

    ]);

    for (const servico of relatorio.servicos) {

        linhas.push([

            servico.nome,

            servico.quantidade,

            moeda(servico.valor)

        ]);

    }

    const csv = '\uFEFF' + linhas
        .map(linha =>
            linha.map(campoCSV).join(';')
        )
        .join('\r\n');

    const arquivo = new Blob([csv], {

        type: 'text/csv;charset=utf-8;'

    });

    const url = URL.createObjectURL(arquivo);

    const link = document.createElement('a');

    link.href = url;

    link.download =
        'financeiro-' +
        relatorio.inicio +
        '-ate-' +
        relatorio.fim +
        '.csv';

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);

}

// FIM FINANCEIRO.JS V1.4

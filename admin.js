
import { supabase } from './supabase.js';

import {
    loginAdmin,
    verificarSessao,
    logoutAdmin,
    recuperarSenha
} from './Auth.js';

const $ = id => document.getElementById(id);

let administrador = null;
let agendamentos = [];
let servicos = [];
let horarios = [];
let clientes = [];

const dias = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado"
];

function moeda(valor) {
    return Number(valor || 0).toLocaleString(
        "pt-BR",
        {
            style: "currency",
            currency: "BRL"
        }
    );
}

function hoje() {
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function dataBR(data) {
    return String(data).split("-")
        .reverse().join("/");
}

function hora(valor) {
    return String(valor || "").slice(0, 5);
}

function escapar(valor) {
    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function mensagem(texto, tipo = "sucesso") {
    $("mensagem-admin").textContent = texto;
    $("mensagem-admin").className = tipo;
}

async function executar(consulta) {
    const { data, error } = await consulta;

    if (error) throw error;

    return data;
}

async function consultarTodos(tabela, campos = "*") {
    const registros = [];
    const limite = 500;

    for (let inicio = 0; ; inicio += limite) {
        const pagina = await executar(
            supabase.from(tabela)
                .select(campos)
                .order("id")
                .range(inicio, inicio + limite - 1)
        );

        registros.push(...pagina);

        if (pagina.length < limite) break;
    }

    return registros;
}

// AUTENTICAÇÃO

async function validarAdministrador(usuario) {

    if (!usuario) return false;

    const { data, error } = await supabase
        .from("administradores")
        .select("id")
        .eq("id", usuario.id)
        .maybeSingle();

    if (error) throw error;

    return Boolean(data);
}

async function abrirPainel(usuario) {

    if (!(await validarAdministrador(usuario))) {
        await logoutAdmin();
        throw new Error("Acesso não autorizado.");
    }

    administrador = usuario;

    $("login").hidden = true;
    $("painel").hidden = false;

    $("usuario-admin").textContent =
        usuario.email;

    $("filtro-data").value = hoje();
    $("bloqueio-data").min = hoje();

    await carregarAgenda();
}

$("form-login").addEventListener(
    "submit",
    async e => {

        e.preventDefault();

        $("btn-login").disabled = true;
        $("mensagem-login").textContent =
            "Verificando acesso...";

        try {

            const usuario = await loginAdmin(
                $("email").value,
                $("senha").value
            );

            await abrirPainel(usuario);

            $("senha").value = "";
            $("mensagem-login").textContent = "";

        } catch (erro) {

            $("mensagem-login").textContent =
                erro.message;

        } finally {

            $("btn-login").disabled = false;

        }
    }
);

$("sair").addEventListener("click", async () => {

    try {
        await logoutAdmin();
        location.reload();
    } catch (erro) {
        mensagem(erro.message, "erro");
    }

});

// AGENDAMENTOS

async function carregarAgenda() {

    try {

        agendamentos = await consultarTodos(
            "agendamentos"
        );

        clientes = await consultarTodos(
            "clientes"
        );

        servicos = await consultarTodos(
            "servicos"
        );

        atualizarIndicadores();
        mostrarAgenda();

    } catch (erro) {

        mensagem(
            "Erro ao carregar agenda: " + erro.message,
            "erro"
        );

    }
}

function atualizarIndicadores() {

    const dataHoje = hoje();
    const mes = dataHoje.slice(0, 7);

    const reservasHoje = agendamentos.filter(
        a => a.data === dataHoje
    );

    $("total-hoje").textContent =
        reservasHoje.filter(
            a => a.status !== "cancelado"
        ).length;

    $("total-pendentes").textContent =
        reservasHoje.filter(
            a => a.status === "confirmado"
        ).length;

    const faturamentoHoje = reservasHoje
        .filter(a => a.status === "concluido")
        .reduce(
            (total, a) => total + Number(a.preco),
            0
        );

    const faturamentoMes = agendamentos
        .filter(a =>
            a.data.startsWith(mes) &&
            a.status === "concluido"
        )
        .reduce(
            (total, a) => total + Number(a.preco),
            0
        );

    $("faturamento-hoje").textContent =
        moeda(faturamentoHoje);

    $("faturamento-mes").textContent =
        moeda(faturamentoMes);
}

function mostrarAgenda() {

    const data = $("filtro-data").value;
    const status = $("filtro-status").value;

    const registros = agendamentos
        .filter(a =>
            (!data || a.data === data) &&
            (status === "todos" ||
             a.status === status)
        )
        .sort((a, b) =>
            (a.data + a.horario).localeCompare(
                b.data + b.horario
            )
        );

    const lista = $("lista-agendamentos");

    lista.innerHTML = "";

    if (!registros.length) {

        lista.textContent =
            "Nenhum agendamento encontrado.";

        return;
    }

    registros.forEach(a => {

        const cliente = clientes.find(
            c => c.id === a.cliente_id
        ) || {};

        const servico = servicos.find(
            s => s.id === a.servico_id
        ) || {};

        const telefone = String(
            cliente.telefone || ""
        ).replace(/\D/g, "");

        const numeroWhatsApp =
            telefone.length <= 11
                ? "55" + telefone
                : telefone;

        const card = document.createElement("div");

        card.className = "reserva";

        card.innerHTML = `
            <h3>${escapar(cliente.nome || "Cliente")}</h3>

            <p>Serviço: ${escapar(servico.nome || "Serviço")}</p>

            <p>Data: ${dataBR(a.data)}</p>

            <p>Horário: ${hora(a.horario)}</p>

            <p>Duração: ${escapar(a.duracao)} min</p>

            <p>Valor: ${moeda(a.preco)}</p>

            <p>Status: ${escapar(a.status)}</p>

            <div class="acoes">

                ${telefone ? `
                    <a class="acao whatsapp"
                       target="_blank"
                       rel="noopener noreferrer"
                       href="https://wa.me/${numeroWhatsApp}">
                        WhatsApp
                    </a>
                ` : ""}

            </div>
        `;

        if (a.status === "confirmado") {

            const acoes = card.querySelector(".acoes");

            const concluir = document.createElement("button");

            concluir.className = "acao concluir";
            concluir.textContent = "Concluir";

            concluir.onclick = () =>
                alterarStatus(a.id, "concluido");

            const cancelar = document.createElement("button");

            cancelar.className = "acao cancelar";
            cancelar.textContent = "Cancelar";

            cancelar.onclick = () =>
                alterarStatus(a.id, "cancelado");

            acoes.append(concluir, cancelar);
        }

        lista.appendChild(card);

    });
}

async function alterarStatus(id, status) {

    if (!confirm("Confirmar alteração do agendamento?")) {
        return;
    }

    try {

        await executar(
            supabase.from("agendamentos")
                .update({ status })
                .eq("id", id)
                .eq("status", "confirmado")
                .select("id")
                .single()
        );

        mensagem("Agendamento atualizado!");

        await carregarAgenda();

    } catch (erro) {

        mensagem(erro.message, "erro");

    }
}

$("filtro-data").onchange = mostrarAgenda;
$("filtro-status").onchange = mostrarAgenda;
$("atualizar-agenda").onclick = carregarAgenda;

// MENU ADMINISTRATIVO

function abrirSecao(id) {

    [
        "secao-servicos",
        "secao-horarios",
        "secao-bloqueios",
        "secao-clientes"
    ].forEach(secao => {

        $(secao).hidden = secao !== id;

    });

    $(id).scrollIntoView({
        behavior: "smooth"
    });
}

// GERENCIAMENTO DE SERVIÇOS

async function carregarServicosAdmin() {

    try {

        servicos = await consultarTodos("servicos");

        servicos.sort(
            (a, b) => a.nome.localeCompare(b.nome)
        );

        const lista = $("lista-servicos-admin");

        lista.innerHTML = "";

        servicos.forEach(s => {

            const card = document.createElement("div");

            card.className = "item-admin";

            card.innerHTML = `
                <h3>${escapar(s.nome)}</h3>
                <p>Preço: ${moeda(s.preco)}</p>
                <p>Duração: ${escapar(s.duracao)} minutos</p>
                <p>${s.ativo ? "Ativo" : "Desativado"}</p>
            `;

            const editar = document.createElement("button");

            editar.className = "btn";
            editar.textContent = "Editar";

            editar.onclick = () => {

                $("servico-id").value = s.id;
                $("servico-nome").value = s.nome;
                $("servico-preco").value = s.preco;
                $("servico-duracao").value = s.duracao;
                $("servico-ativo").checked = s.ativo === true;

                $("form-servico").scrollIntoView({
                    behavior: "smooth"
                });
            };

            card.appendChild(editar);
            lista.appendChild(card);

        });

    } catch (erro) {

        mensagem(erro.message, "erro");

    }
}

$("gerenciar-servicos").onclick = async () => {

    abrirSecao("secao-servicos");
    await carregarServicosAdmin();

};

function limparServico() {

    $("form-servico").reset();
    $("servico-id").value = "";
    $("servico-ativo").checked = true;

}

$("novo-servico").onclick = limparServico;

$("form-servico").onsubmit = async e => {

    e.preventDefault();

    const id = $("servico-id").value;

    const dados = {
        nome: $("servico-nome").value.trim(),
        preco: Number($("servico-preco").value),
        duracao: Number($("servico-duracao").value),
        ativo: $("servico-ativo").checked
    };

    if (!dados.nome ||
        !Number.isFinite(dados.preco) ||
        dados.preco < 0 ||
        !Number.isInteger(dados.duracao) ||
        dados.duracao < 1) {

        mensagem("Confira os dados do serviço.", "erro");
        return;
    }

    const botao = e.submitter;
    if (botao) botao.disabled = true;

    try {

        if (id) {

            await executar(
                supabase.from("servicos")
                    .update(dados)
                    .eq("id", id)
                    .select("id")
                    .single()
            );

        } else {

            await executar(
                supabase.from("servicos")
                    .insert(dados)
                    .select("id")
                    .single()
            );

        }

        mensagem("Serviço salvo com sucesso!");

        limparServico();

        await carregarServicosAdmin();

    } catch (erro) {

        mensagem(erro.message, "erro");

    } finally {

        if (botao) botao.disabled = false;

    }
};

// HORÁRIOS DE FUNCIONAMENTO

async function carregarHorariosAdmin() {

    try {

        horarios = await consultarTodos("horarios");

        const lista = $("lista-horarios-admin");

        lista.innerHTML = "";

        dias.forEach((dia, i) => {

            const registros = horarios.filter(
                h => h.dia_semana === i
            );

            if (registros.length > 1) {
                throw new Error(
                    "Existe mais de um expediente para " + dia
                );
            }

            const registro = registros[0];

            const card = document.createElement("div");

            card.className = "item-admin";

            card.innerHTML = `

                <h3>${dia}</h3>

                <label>
                    <input type="checkbox"
                           id="ativo-${i}"
                           ${registro?.ativo ? "checked" : ""}>
                    Aberto para atendimento
                </label>

                <div class="linha-horario">

                    <div>

                        <label>Abertura</label>

                        <input type="time"
                               id="abertura-${i}"
                               value="${hora(registro?.abertura) || "09:00"}"
                               required>

                    </div>

                    <div>

                        <label>Fechamento</label>

                        <input type="time"
                               id="fechamento-${i}"
                               value="${hora(registro?.fechamento) || "19:00"}"
                               required>

                    </div>

                </div>
            `;

            lista.appendChild(card);

        });

    } catch (erro) {

        $("lista-horarios-admin").replaceChildren();
        mensagem(erro.message, "erro");

    }
}

$("gerenciar-horarios").onclick = async () => {

    abrirSecao("secao-horarios");

    await carregarHorariosAdmin();

};

$("form-horarios").onsubmit = async e => {

    e.preventDefault();

    const dados = [];

    for (let i = 0; i < 7; i++) {

        if (!$(`abertura-${i}`)) return;

        const abertura = $(`abertura-${i}`).value;
        const fechamento = $(`fechamento-${i}`).value;
        const ativo = $(`ativo-${i}`).checked;

        if (!abertura || !fechamento ||
            abertura >= fechamento) {

            mensagem(
                "Horário inválido: " + dias[i],
                "erro"
            );

            return;
        }

        dados.push({
            dia_semana: i,
            abertura,
            fechamento,
            ativo
        });

    }

    const botao = e.submitter;
    if (botao) botao.disabled = true;

    try {

        for (const item of dados) {

            const existente = horarios.find(
                h => h.dia_semana === item.dia_semana
            );

            if (existente) {

                await executar(
                    supabase.from("horarios")
                        .update(item)
                        .eq("id", existente.id)
                        .select("id")
                        .single()
                );

            } else {

                await executar(
                    supabase.from("horarios")
                        .insert(item)
                        .select("id")
                        .single()
                );

            }
        }

        mensagem("Horários atualizados com sucesso!");

    } catch (erro) {

        mensagem(
            "Confira os horários: algumas alterações podem ter sido salvas. " +
            erro.message,
            "erro"
        );

    } finally {

        await carregarHorariosAdmin();

        if (botao) botao.disabled = false;

    }
};

// BLOQUEIOS DE HORÁRIOS

function dataHoraLocal(valor) {

    return new Date(valor).toLocaleString(
        "pt-BR",
        {
            timeZone: "America/Sao_Paulo"
        }
    );
}

async function carregarBloqueios() {

    try {

        const bloqueios = await consultarTodos(
            "bloqueios"
        );

        const lista = $("lista-bloqueios");

        lista.innerHTML = "";

        bloqueios.sort(
            (a, b) => a.inicio.localeCompare(b.inicio)
        );

        bloqueios.forEach(b => {

            const card = document.createElement("div");

            card.className = "item-admin";

            card.innerHTML = `
                <h3>${escapar(b.motivo || "Bloqueio")}</h3>

                <p>Início: ${dataHoraLocal(b.inicio)}</p>

                <p>Fim: ${dataHoraLocal(b.fim)}</p>
            `;

            const remover = document.createElement("button");

            remover.className = "acao cancelar";
            remover.textContent = "Remover bloqueio";

            remover.onclick = async () => {

                if (!confirm("Remover este bloqueio?")) {
                    return;
                }

                try {

                    await executar(
                        supabase.from("bloqueios")
                            .delete()
                            .eq("id", b.id)
                            .select("id")
                            .single()
                    );

                    mensagem("Bloqueio removido!");

                    await carregarBloqueios();

                } catch (erro) {

                    mensagem(erro.message, "erro");

                }
            };

            card.appendChild(remover);
            lista.appendChild(card);

        });

        if (!bloqueios.length) {
            lista.textContent = "Nenhum bloqueio cadastrado.";
        }

    } catch (erro) {

        mensagem(erro.message, "erro");

    }
}

$("bloquear-horarios").onclick = async () => {

    abrirSecao("secao-bloqueios");

    await carregarBloqueios();

};

$("bloqueio-dia-inteiro").onchange = () => {

    $("periodo-bloqueio").hidden =
        $("bloqueio-dia-inteiro").checked;

};

$("form-bloqueio").onsubmit = async e => {

    e.preventDefault();

    const data = $("bloqueio-data").value;

    const diaInteiro =
        $("bloqueio-dia-inteiro").checked;

    let inicio;
    let fim;

    if (!data || data < hoje()) {

        mensagem("Selecione uma data válida.", "erro");
        return;

    }

    if (diaInteiro) {

        inicio = new Date(
            data + "T00:00:00-03:00"
        );

        fim = new Date(
            inicio.getTime() + 86400000
        );

    } else {

        const hInicio = $("bloqueio-inicio").value;
        const hFim = $("bloqueio-fim").value;

        if (!hInicio || !hFim || hInicio >= hFim) {

            mensagem("Período inválido.", "erro");
            return;

        }

        inicio = new Date(
            data + "T" + hInicio + ":00-03:00"
        );

        fim = new Date(
            data + "T" + hFim + ":00-03:00"
        );

    }

    const botao = e.submitter;
    if (botao) botao.disabled = true;

    try {

        const conflitos = await executar(
            supabase.from("agendamentos")
                .select("id")
                .eq("status", "confirmado")
                .lt("inicio", fim.toISOString())
                .gt("fim", inicio.toISOString())
                .limit(1)
        );

        if (conflitos.length) {

            throw new Error(
                "Já existe agendamento confirmado neste período."
            );

        }

        await executar(
            supabase.from("bloqueios")
                .insert({
                    inicio: inicio.toISOString(),
                    fim: fim.toISOString(),
                    motivo: $("bloqueio-motivo").value.trim()
                        || "Bloqueio administrativo"
                })
                .select("id")
                .single()
        );

        mensagem("Horário bloqueado com sucesso!");

        $("form-bloqueio").reset();
        $("periodo-bloqueio").hidden = false;

        await carregarBloqueios();

    } catch (erro) {

        mensagem(erro.message, "erro");

    } finally {

        if (botao) botao.disabled = false;

    }
};

// CLIENTES

function mostrarClientes() {

    const busca = $("buscar-cliente")
        .value.toLowerCase().trim()

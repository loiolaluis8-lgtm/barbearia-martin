const servicos = [
    { id: 1, nome: "Corte masculino", preco: 35, duracao: 30 },
    { id: 2, nome: "Barba", preco: 25, duracao: 20 },
    { id: 3, nome: "Corte + barba", preco: 55, duracao: 50 },
    { id: 4, nome: "Sobrancelha", preco: 15, duracao: 15 }
];

const funcionamento = {
    0: null,
    1: ["09:00", "19:00"],
    2: ["09:00", "19:00"],
    3: ["09:00", "19:00"],
    4: ["09:00", "19:00"],
    5: ["09:00", "19:00"],
    6: ["08:00", "17:00"]
};

const dias = [
    "Domingo", "Segunda-feira", "Terça-feira",
    "Quarta-feira", "Quinta-feira",
    "Sexta-feira", "Sábado"
];

const lista = document.getElementById("lista-servicos");
const campoServico = document.getElementById("servico");
const campoData = document.getElementById("data");
const campoHorario = document.getElementById("horario");
const formulario = document.getElementById("form-agendamento");
const mensagem = document.getElementById("mensagem");

function moeda(valor) {
    return valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function dataLocal() {
    const agora = new Date();
    return agora.getFullYear() + "-" +
        String(agora.getMonth() + 1).padStart(2, "0") + "-" +
        String(agora.getDate()).padStart(2, "0");
}

function carregarServicos() {
    lista.innerHTML = "";

    servicos.forEach(s => {
        lista.innerHTML += `
            <div class="servico">
                <div>
                    <h3>${s.nome}</h3>
                    <p>${s.duracao} minutos</p>
                </div>
                <span class="preco">${moeda(s.preco)}</span>
            </div>
        `;

        const opcao = document.createElement("option");
        opcao.value = s.id;
        opcao.textContent = s.nome + " - " + moeda(s.preco);
        campoServico.appendChild(opcao);
    });
}

function minutos(hora) {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + m;
}

function formatarHora(valor) {
    return String(Math.floor(valor / 60)).padStart(2, "0") +
        ":" + String(valor % 60).padStart(2, "0");
}

function reservas() {
    return JSON.parse(
        localStorage.getItem("martin_agendamentos") || "[]"
    );
}

function carregarHorarios() {
    campoHorario.innerHTML =
        '<option value="">Selecione um horário</option>';

    const data = campoData.value;
    const servico = servicos.find(
        s => s.id === Number(campoServico.value)
    );

    if (!data || !servico) return;

    const dia = new Date(data + "T12:00:00").getDay();
    const expediente = funcionamento[dia];

    if (!expediente) {
        campoHorario.innerHTML =
            '<option value="">Barbearia fechada</option>';
        return;
    }

    const inicio = minutos(expediente[0]);
    const fim = minutos(expediente[1]);
    const ocupados = reservas().filter(r => r.data === data);
    const agora = new Date();

    let quantidade = 0;

    for (let h = inicio; h + servico.duracao <= fim; h += 15) {
        const horario = formatarHora(h);

        const momento = new Date(data + "T" + horario + ":00");

        if (momento <= agora) continue;

        const conflito = ocupados.some(r => {
            const a = minutos(r.horario);
            const b = a + r.duracao;

            return h < b && h + servico.duracao > a;
        });

        if (!conflito) {
            const opcao = document.createElement("option");
            opcao.value = horario;
            opcao.textContent = horario;
            campoHorario.appendChild(opcao);
            quantidade++;
        }
    }

    if (quantidade === 0) {
        campoHorario.innerHTML =
            '<option value="">Sem horários disponíveis</option>';
    }
}

function carregarFuncionamento() {
    const elemento = document.getElementById(
        "horarios-funcionamento"
    );

    elemento.innerHTML = dias.map((dia, i) => {
        const h = funcionamento[i];

        return `
            <div class="servico">
                <span>${dia}</span>
                <span>${h ? h.join(" às ") : "Fechado"}</span>
            </div>
        `;
    }).join("");
}

formulario.addEventListener("submit", e => {
    e.preventDefault();

    const nome = document.getElementById("nome").value.trim();
    const telefone = document.getElementById("telefone")
        .value.replace(/\D/g, "");

    const servico = servicos.find(
        s => s.id === Number(campoServico.value)
    );

    const data = campoData.value;
    const horario = campoHorario.value;

    if (!nome || telefone.length < 10 ||
        telefone.length > 11 || !servico || !data || !horario) {
        mensagem.className = "erro";
        mensagem.textContent = "Confira todos os dados.";
        return;
    }

    const momento = new Date(data + "T" + horario + ":00");
    const expediente = funcionamento[momento.getDay()];
    const inicio = minutos(horario);

    if (!expediente || momento <= new Date() ||
        inicio < minutos(expediente[0]) ||
        inicio + servico.duracao > minutos(expediente[1])) {
        mensagem.className = "erro";
        mensagem.textContent = "Horário inválido.";
        carregarHorarios();
        return;
    }

    const agendamentos = reservas();

    const conflito = agendamentos.some(r =>
        r.data === data &&
        inicio < minutos(r.horario) + r.duracao &&
        inicio + servico.duracao > minutos(r.horario)
    );

    if (conflito) {
        mensagem.className = "erro";
        mensagem.textContent = "Horário indisponível.";
        carregarHorarios();
        return;
    }

    agendamentos.push({
        id: Date.now(),
        nome: nome,
        telefone: telefone,
        servico: servico.nome,
        preco: servico.preco,
        duracao: servico.duracao,
        data: data,
        horario: horario,
        status: "confirmado"
    });

    localStorage.setItem(
        "martin_agendamentos",
        JSON.stringify(agendamentos)
    );

    mensagem.className = "sucesso";
    mensagem.textContent =
        "Agendamento de teste registrado com sucesso!";

    formulario.reset();
    carregarHorarios();
});

campoData.min = dataLocal();

campoData.addEventListener("change", carregarHorarios);
campoServico.addEventListener("change", carregarHorarios);

carregarServicos();
carregarFuncionamento();

document.getElementById("informacoes-contato").textContent =
    "Em breve, nosso contato e endereço estarão disponíveis.";

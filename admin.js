import { supabase } from './supabase.js';
import { loginAdmin, verificarSessao, logoutAdmin, recuperarSenha } from './Auth.js';
const $ = id => document.getElementById(id);
const dias = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
let agendamentos=[], clientes=[], servicos=[], horarios=[];
const hoje=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const moeda=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const hora=v=>String(v||'').slice(0,5);
const dataBR=v=>String(v||'').split('-').reverse().join('/');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function msg(t,erro=false){$('mensagem-admin').textContent=t;$('mensagem-admin').className=erro?'erro':'sucesso';}
function loginMsg(t){$('mensagem-login').textContent=t;}
async function executar(q){const {data,error}=await q;if(error)throw error;return data;}
async function todos(t){let r=[];for(let i=0;;i+=500){const p=await executar(supabase.from(t).select('*').order('id').range(i,i+499));r.push(...p);if(p.length<500)return r;}}
function evento(id,t,f){$(id)?.addEventListener(t,f);}
function botao(t,classe,f){const b=document.createElement('button');b.type='button';b.textContent=t;b.className=classe;b.onclick=f;return b;}
function card(lista,html,classe='item-admin'){const d=document.createElement('div');d.className=classe;d.innerHTML=html;lista.append(d);return d;}
function whats(t){const n=String(t||'').replace(/\D/g,'');return n?`<a class="acao whatsapp" target="_blank" rel="noopener noreferrer" href="https://wa.me/${n.length<=11?'55'+n:n}">WhatsApp</a>`:'';}
async function abrirPainel(u){const a=await executar(supabase.from('administradores').select('id').eq('id',u.id).maybeSingle());if(!a){await logoutAdmin();throw Error('Acesso não autorizado.');}$('usuario-admin').textContent=u.email;$('filtro-data').value=hoje();$('bloqueio-data').min=hoje();$('login').hidden=true;$('painel').hidden=false;await carregarAgenda();}
async function carregarAgenda(){try{[agendamentos,clientes,servicos]=await Promise.all(['agendamentos','clientes','servicos'].map(todos));const h=hoje(), r=agendamentos.filter(a=>a.data===h);const soma=a=>a.filter(x=>x.status==='concluido').reduce((s,x)=>s+Number(x.preco||0),0);$('total-hoje').textContent=r.filter(a=>a.status!=='cancelado').length;$('total-pendentes').textContent=r.filter(a=>a.status==='confirmado').length;$('faturamento-hoje').textContent=moeda(soma(r));$('faturamento-mes').textContent=moeda(soma(agendamentos.filter(a=>String(a.data).startsWith(h.slice(0,7)))));mostrarAgenda();}catch(e){msg(e.message,true);}}
function mostrarAgenda(){const l=$('lista-agendamentos'),d=$('filtro-data').value,s=$('filtro-status').value;l.replaceChildren();const r=agendamentos.filter(a=>(!d||a.data===d)&&(s==='todos'||a.status===s)).sort((a,b)=>(a.data+a.horario).localeCompare(b.data+b.horario));for(const a of r){const c=clientes.find(c=>c.id===a.cliente_id)||{},v=servicos.find(s=>s.id===a.servico_id)||{};const el=card(l,`<h3>${esc(c.nome||'Cliente')}</h3><p>Serviço: ${esc(v.nome||'Serviço')}</p><p>Data: ${esc(dataBR(a.data))}</p><p>Horário: ${esc(hora(a.horario))}</p><p>Duração: ${esc(a.duracao)} min</p><p>Valor: ${moeda(a.preco)}</p><p>Status: ${esc(a.status)}</p><div class="acoes">${whats(c.telefone)}</div>`,'reserva');if(a.status==='confirmado')for(const [t,s] of [['Concluir','concluido'],['Cancelar','cancelado']])el.querySelector('.acoes').append(botao(t,'acao '+(s==='concluido'?'concluir':'cancelar'),async()=>{if(!confirm('Confirmar alteração?'))return;try{await executar(supabase.from('agendamentos').update({status:s}).eq('id',a.id).eq('status','confirmado').select('id').single());msg('Agendamento atualizado!');await carregarAgenda();}catch(e){msg(e.message,true);}}));}if(!r.length)l.textContent='Nenhum agendamento encontrado.';}
function secao(id){for(const s of ['servicos','horarios','bloqueios','clientes'])$('secao-'+s).hidden=s!==id;$('secao-'+id).scrollIntoView({behavior:'smooth'});}
function limparServico(){$('form-servico').reset();$('servico-id').value='';$('servico-ativo').checked=true;}
async function carregarServicos(){servicos=await todos('servicos');const l=$('lista-servicos-admin');l.replaceChildren();for(const s of servicos.sort((a,b)=>a.nome.localeCompare(b.nome))){const el=card(l,`<h3>${esc(s.nome)}</h3><p>Preço: ${moeda(s.preco)}</p><p>Duração: ${esc(s.duracao)} min</p><p>${s.ativo?'Ativo':'Desativado'}</p>`);el.append(botao('Editar','btn',()=>{for(const k of ['id','nome','preco','duracao'])$('servico-'+k).value=s[k];$('servico-ativo').checked=!!s.ativo;$('form-servico').scrollIntoView({behavior:'smooth'});}));}}
async function salvarServico(){const id=$('servico-id').value,d={nome:$('servico-nome').value.trim(),preco:Number($('servico-preco').value),duracao:Number($('servico-duracao').value),ativo:$('servico-ativo').checked};if(!d.nome||!Number.isFinite(d.preco)||d.preco<0||!Number.isInteger(d.duracao)||d.duracao<1)throw Error('Confira os dados do serviço.');const q=supabase.from('servicos');await executar((id?q.update(d).eq('id',id):q.insert(d)).select('id').single());limparServico();await carregarServicos();msg('Serviço salvo!');}
async function carregarHorarios(){horarios=await todos('horarios');const l=$('lista-horarios-admin');l.replaceChildren();dias.forEach((dia,i)=>{const r=horarios.filter(h=>Number(h.dia_semana)===i);if(r.length>1)throw Error('Expediente duplicado: '+dia);const h=r[0];card(l,`<h3>${dia}</h3><label><input type="checkbox" id="ativo-${i}" ${h?.ativo?'checked':''}> Aberto para atendimento</label><div class="linha-horario"><div><label>Abertura</label><input type="time" id="abertura-${i}" value="${esc(hora(h?.abertura)||'09:00')}" required></div><div><label>Fechamento</label><input type="time" id="fechamento-${i}" value="${esc(hora(h?.fechamento)||'19:00')}" required></div></div>`);});}
async function salvarHorarios(){const dados=dias.map((dia,i)=>{const abertura=$('abertura-'+i).value,fechamento=$('fechamento-'+i).value,ativo=$('ativo-'+i).checked;if(!abertura||!fechamento||abertura>=fechamento)throw Error('Horário inválido: '+dia);return {dia_semana:i,abertura,fechamento,ativo};});try{for(const d of dados){const h=horarios.find(h=>Number(h.dia_semana)===d.dia_semana),q=supabase.from('horarios');await executar((h?q.update(d).eq('id',h.id):q.insert(d)).select('id').single());}msg('Horários atualizados!');}catch(e){throw Error('Algumas alterações podem ter sido salvas: '+e.message);}finally{await carregarHorarios();}}
const local=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
async function carregarBloqueios(){const r=await todos('bloqueios'),l=$('lista-bloqueios');l.replaceChildren();for(const b of r.sort((a,b)=>a.inicio.localeCompare(b.inicio))){const el=card(l,`<h3>${esc(b.motivo||'Bloqueio')}</h3><p>Início: ${esc(local(b.inicio))}</p><p>Fim: ${esc(local(b.fim))}</p>`);el.append(botao('Remover bloqueio','acao cancelar',async()=>{if(!confirm('Remover bloqueio?'))return;try{await executar(supabase.from('bloqueios').delete().eq('id',b.id).select('id').single());await carregarBloqueios();msg('Bloqueio removido!');}catch(e){msg(e.message,true);}}));}if(!r.length)l.textContent='Nenhum bloqueio cadastrado.';}
async function salvarBloqueio(){const d=$('bloqueio-data').value,inteiro=$('bloqueio-dia-inteiro').checked;if(!d||d<hoje())throw Error('Selecione uma data válida.');const a=inteiro?'00:00':$('bloqueio-inicio').value,b=$('bloqueio-fim').value;if(!inteiro&&(!a||!b||a>=b))throw Error('Período inválido.');const inicio=new Date(d+'T'+a+':00-03:00'),fim=inteiro?new Date(inicio.getTime()+86400000):new Date(d+'T'+b+':00-03:00');const r=await executar(supabase.from('agendamentos').select('id').eq('status','confirmado').lt('inicio',fim.toISOString()).gt('fim',inicio.toISOString()).limit(1));if(r.length)throw Error('Já existe agendamento confirmado neste período.');await executar(supabase.from('bloqueios').insert({inicio:inicio.toISOString(),fim:fim.toISOString(),motivo:$('bloqueio-motivo').value.trim()||'Bloqueio administrativo'}).select('id').single());$('form-bloqueio').reset();$('periodo-bloqueio').hidden=false;await carregarBloqueios();msg('Horário bloqueado!');}
function mostrarClientes(){const q=$('buscar-cliente').value.toLowerCase().trim(),l=$('lista-clientes');l.replaceChildren();for(const c of clientes.filter(c=>String(c.nome||'').toLowerCase().includes(q)||String(c.telefone||'').includes(q)))card(l,`<h3>${esc(c.nome)}</h3><p>WhatsApp: ${esc(c.telefone)}</p><p>Atendimentos concluídos: ${agendamentos.filter(a=>a.cliente_id===c.id&&a.status==='concluido').length}</p>${whats(c.telefone)}`);if(!l.children.length)l.textContent='Nenhum cliente encontrado.';}
function acao(id,t,f){evento(id,t,async e=>{if(t==='submit')e.preventDefault();const b=e.submitter;if(b)b.disabled=true;try{await f();}catch(e){msg(e.message,true);}finally{if(b)b.disabled=false;}});}
async function iniciar(){evento('form-login','submit',async e=>{e.preventDefault();$('btn-login').disabled=true;loginMsg('Verificando acesso...');try{await abrirPainel(await loginAdmin($('email').value,$('senha').value));$('senha').value='';loginMsg('');}catch(e){loginMsg(e.message);}finally{$('btn-login').disabled=false;}});for(const id of ['esqueci-senha','recuperar-senha'])evento(id,'click',async()=>{const email=$('email').value.trim();if(!email)return loginMsg('Informe seu e-mail.');try{await recuperarSenha(email);loginMsg('Confira sua caixa de e-mail.');}catch(e){loginMsg(e.message);}});acao('sair','click',async()=>{await logoutAdmin();location.reload();});evento('filtro-data','change',mostrarAgenda);evento('filtro-status','change',mostrarAgenda);acao('atualizar-agenda','click',carregarAgenda);acao('gerenciar-servicos','click',async()=>{secao('servicos');await carregarServicos();});evento('novo-servico','click',limparServico);acao('form-servico','submit',salvarServico);acao('gerenciar-horarios','click',async()=>{secao('horarios');await carregarHorarios();});acao('form-horarios','submit',salvarHorarios);acao('bloquear-horarios','click',async()=>{secao('bloqueios');await carregarBloqueios();});evento('bloqueio-dia-inteiro','change',()=>{$('periodo-bloqueio').hidden=$('bloqueio-dia-inteiro').checked;});acao('form-bloqueio','submit',salvarBloqueio);evento('buscar-cliente','input',mostrarClientes);acao('gerenciar-clientes','click',async()=>{secao('clientes');clientes=await todos('clientes');mostrarClientes();});try{const u=await verificarSessao();if(u)await abrirPainel(u);loginMsg('');}catch(e){loginMsg(e.message);}finally{$('btn-login').disabled=false;for(const id of ['esqueci-senha','recuperar-senha'])if($(id))$(id).disabled=false;}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();

 // CONFIGURACOES ADMINISTRATIVAS V1.3

import {
    carregarConfiguracoes,
    salvarConfiguracoes
} from './configuracoes.js';

async function abrirConfiguracoes() {

    for (const nome of [
        'servicos',
        'horarios',
        'bloqueios',
        'clientes'
    ]) {

        $('secao-' + nome).hidden = true;

    }

    $('secao-configuracoes').hidden = false;

    $('mensagem-configuracoes').textContent =
        'Carregando configurações...';

    try {

        const dados = await carregarConfiguracoes();

        $('config-nome').value =
            dados.nome || '';

        $('config-whatsapp').value =
            dados.whatsapp || '';

        $('config-endereco').value =
            dados.endereco || '';

        $('config-instagram').value =
            dados.instagram || '';

        $('mensagem-configuracoes').textContent = '';

    } catch (erro) {

        $('mensagem-configuracoes').textContent =
            erro.message;

        $('mensagem-configuracoes').className =
            'erro';

    }

    $('secao-configuracoes').scrollIntoView({
        behavior: 'smooth'
    });

}

function iniciarConfiguracoes() {

    evento(
        'gerenciar-configuracoes',
        'click',
        abrirConfiguracoes
    );

    for (const id of [
        'gerenciar-servicos',
        'gerenciar-horarios',
        'bloquear-horarios',
        'gerenciar-clientes'
    ]) {

        evento(id, 'click', () => {

            $('secao-configuracoes').hidden = true;

        });

    }

    evento(
        'form-configuracoes',
        'submit',
        async e => {

            e.preventDefault();

            const botao = e.submitter;
            const aviso = $('mensagem-configuracoes');

            if (botao) botao.disabled = true;

            aviso.textContent = 'Salvando...';
            aviso.className = '';

            try {

                const dados = await salvarConfiguracoes({

                    nome: $('config-nome').value,

                    whatsapp: $('config-whatsapp').value,

                    endereco: $('config-endereco').value,

                    instagram: $('config-instagram').value

                });

                $('config-nome').value = dados.nome;

                $('config-whatsapp').value = dados.whatsapp;

                aviso.textContent =
                    'Configurações salvas com sucesso!';

                aviso.className = 'sucesso';

            } catch (erro) {

                aviso.textContent =
                    erro.message ||
                    'Erro ao salvar configurações.';

                aviso.className = 'erro';

            } finally {

                if (botao) botao.disabled = false;

            }

        }
    );

}

if (document.readyState === 'loading') {

    document.addEventListener(
        'DOMContentLoaded',
        iniciarConfiguracoes,
        { once: true }
    );

} else {

    iniciarConfiguracoes();

}

// FIM DA ATUALIZACAO V1.3

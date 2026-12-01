
import { supabase } from './supabase.js';

export async function carregarConfiguracoes() {

    const { data, error } = await supabase
        .from('configuracoes')
        .select('*')
        .eq('id', 1)
        .single();

    if (error) throw error;

    return data;
}

export async function salvarConfiguracoes(dados) {

    const nome = String(dados.nome || '').trim();

    let whatsapp = String(dados.whatsapp || '')
        .replace(/\D/g, '');

    if (whatsapp.length === 10 ||
        whatsapp.length === 11) {

        whatsapp = '55' + whatsapp;

    }

    if (nome.length < 3) {

        throw new Error(
            'Informe o nome da barbearia.'
        );

    }

    if (!/^55[1-9]\d\d{8,9}$/.test(whatsapp)) {

        throw new Error(
            'Informe um WhatsApp válido com DDD.'
        );

    }

    const configuracao = {

        nome: nome,

        whatsapp: whatsapp,

        endereco: String(
            dados.endereco || ''
        ).trim(),

        instagram: String(
            dados.instagram || ''
        ).trim(),

        atualizado_em: new Date().toISOString()

    };

    const { data, error } = await supabase
        .from('configuracoes')
        .update(configuracao)
        .eq('id', 1)
        .select()
        .single();

    if (error) throw error;

    return data;
}

// FIM CONFIGURACOES.JS V1.3

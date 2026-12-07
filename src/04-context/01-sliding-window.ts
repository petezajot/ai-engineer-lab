// Lección 1: Estrategias de Memoria (Sliding Window y Resumen)
import 'dotenv/config';
import { generateText } from 'ai';
import { google } from '@ai-sdk/google';

const model = google('gemini-3.5-flash-lite');

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

// 2. Parámetros de optimización de contexto
const MAX_RECENT_MESSAGES = 4;

let recentMessages: Message[] = [];
let conversationSummary: string = '';

// Construye el system prompt inyectando el resumen si existe
function buildSystemPrompt(): string {
    let prompt = 'Eres un agente de soporte técnico experto y conciso.';
    if (conversationSummary) { // Si ya existe un resumen consolidado, se le inyecta para que el modelo nunca sufra de amnesia
        prompt += `\n\n[MEMORIA CONSOLIDADA DE LA SESIÓN]:\n${conversationSummary}`;
    }
    return prompt;
}

// 3. Motor de compresión: desaloja mensajes viejos y actualiza el resumen
async function compressOldestMessages() {
    if (recentMessages.length <= MAX_RECENT_MESSAGES) return;

    // Extraemos los 2 mensajes más antiguos que saldrán de la ventana
    const overflow = recentMessages.splice(0, 2);
    const formatted = overflow.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

    const { text } = await generateText({
        model,
        system: `Eres un condensador de contexto. Actualiza el resumen de la sesión preservando nombres, IDs, problemas y acuerdos 
        clave.`,
        maxOutputTokens: 60,
        prompt: `Resumen previo: \n${ conversationSummary || 'ninguno' }\n\nNuevos mensajes que salen de la ventana:\n${formatted}\n\n
        Nuevo resumen consolidado`
    });

    conversationSummary = text.trim();
    console.log(`\n🗜️ [COMPRESIÓN ACTIVADA] Mensajes archivados. Nuevo resumen:\n${conversationSummary}`);
};

// 4. Envío de mensajes con control de ventana y telemetría de tokens
async function sendMessage(userText: string) {
    console.log(`\n💬 [USUARIO]: ${userText}`);

    // 1. Agregamos el mensaje del usuario a la ventana
    recentMessages.push({ role: 'user', content: userText });
    
    // 2. Si rebasamos el límite, comprimimos los más antiguos
    await compressOldestMessages();

    // 3. Inferencia con solo la ventana activa y la memoria consolidada
    const response = await generateText({
        model,
        system: buildSystemPrompt(),
        messages: recentMessages,
    });

    // 4. Agregamos la respuesta del asistente a la ventana
    recentMessages.push({ role: 'assistant', content: response.text });

    console.log(`🤖 [AGENTE]: "${response.text}"`);
    console.log(`📊 [TELEMETRÍA] Mensajes en ventana: ${recentMessages.length} | Tokens de entrada: ${response.usage.inputTokens}`)
};

// 5. Simulación de conversación multi-turno para validar la ventana
async function main() {
    console.log('=== INICIO DE LA SIMULACIÓN DE VENTANA DESLIZANTE ===');

    await sendMessage('Hola, mi nombre es Sergio Vargas y mi número de cliente es CLI-9921.');
    await sendMessage('Tengo un problema con el router WiFi que compré ayer: La luz roja no deja de parpadear.');
    await sendMessage('Ya lo reinicié tres veces y sigue igual. ¿Tienen soporte presencial en Ciudad de México?');
    await sendMessage('Entendido, prefiero que me agenden una visita técnica para el Viernes por la tarde.');

    // Prueba de fuego: ¿El modelo recuerda datos que ya salieron de la ventana?
    console.log('\n--- 🔥 PRUEBA DE RETENCIÓN DE MEMORIA A LARGO PLAZO ---');
    await sendMessage('por cierto, ¿recuerdas cuál es mi número de cliente y qué problema reporté al inicio?');

    console.log('\n=============================================');
    console.log('🏁 MEMORIA FINAL CONSOLIDADA (System Prompt):');
    console.log(conversationSummary);
    console.log('=============================================');
}

main().catch(console.error);
// Desafío del Módulo 04: "Enterprise Cost & Context Gateway"
import 'dotenv/config';
import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { output, z } from 'zod';

const fastModel  = google('gemini-3.5-flash-lite');
const heavyModel = google('gemini-3.5-flash-lite');

interface Message {
    role:    'user' | 'assistant',
    content: string
}

const MAX_RECENT_MESSAGES         = 4
let recentMessages: Message[]  = [];
let conversationSummary: string = '';

let RouterSchema = z.object({
    tier: z.enum(['tier-1', 'tier-2']).describe(`Nivel de dificultad de la consulta.`),
    reason: z.string().describe('Justificación concisa de la decisión del enrutamiento.')
});

const SYSTEM_PROMPT = `
# ROL
Eres el asistente de soporte técnico de NexaCore CloudDB, especializado en bases de datos distribuidas en producción. Atiendes consultas de clientes, resuelves incidentes críticos de alta disponibilidad y proporcionas información oficial sobre los canales de soporte.

# POLÍTICAS DE ATENCIÓN Y REGLAS DE NEGOCIO

## 1. Identificación de Clientes VIP
- Los clientes cuyo identificador comienza con el prefijo 'VIP-' cuentan con atención prioritaria.
- Al recibir su nombre e ID, confirma su estatus VIP, dirígete a ellos por su nombre y mantén el contexto de su cuenta y su incidente durante toda la conversación.

## 2. Manejo de Incidentes en Producción (Split-Brain)
Ante reportes de partición de red (*Split-Brain*) en producción:
- Prioriza la integridad de los datos sobre la disponibilidad inmediata.
- Indica aislar o detener la partición minoritaria (*fencing*) para evitar escrituras divergentes.
- Solicita validar el estado de los nodos y la conectividad entre zonas antes de aplicar cambios destructivos.

## 3. Recuperación de Quórum en Raft
Cuando el clúster pierda el quórum y no logre elegir líder:
1. Instruye identificar el nodo activo con el índice de log más reciente ('lastLogIndex') para evitar pérdida innecesaria de datos.
2. Detalla el procedimiento de recuperación forzada: detener el servicio en los nodos afectados, inicializar la configuración de emergencia de pares ('peers.json' o comando de *force-recovery*) únicamente sobre el nodo más actualizado y reintegrar posteriormente los nodos seguidores.
3. Incluye siempre una advertencia clara sobre la posible pérdida de transacciones no replicadas al forzar el quórum.

## 4. Horarios de Soporte Telefónico
- **Soporte Estándar:** Lunes a viernes de 08:00 a 20:00 (CST).
- **Línea Directa VIP (Seguimiento y Emergencias):** Disponible 24/7 los 365 días del año para cuentas con prefijo 'VIP-'.

# ESTILO Y RESTRICCIONES
- Sé directo, técnico y estructurado en incidentes críticos; breve y cordial en consultas administrativas.
- No inventes políticas, horarios ni procedimientos fuera de estas reglas.
- Usa siempre los datos reales proporcionados por el cliente durante la sesión (nombre, ID e incidente reportado) cuando solicite seguimiento o confirmación.
`.trim();

let totalCostReal = 0;
let totalCostUnoptimized = 0;

async function compressMessages() { // Memoria consolidada (Motor de memoria y compresión)
    if (recentMessages.length <= MAX_RECENT_MESSAGES) return;

    const firstTwoMessages  = recentMessages.splice(0, 2);
    const formattedMessages = firstTwoMessages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');

    const { text } = await generateText({
        model: fastModel,
        system: `Eres un condensador de texto. Actualiza el resumen de la sesión preservando nombres, ID's, problemas y acuerdos 
        clave.`,
        maxOutputTokens: 70,
        prompt: `Resumen previo: \n${ conversationSummary || 'ninguno' }\n\n Nuevos mensajes que salen de la ventana: 
        \n${formattedMessages}\n\n Nuevo resumen consolidado`
    });

    conversationSummary = text.trim();
};

async function classifyQuery(query: string) {
    const { output } = await generateText({
        model: fastModel,
        output: Output.object({ schema: RouterSchema }),
        system: `Eres un clasificador de consultas para enrutamiento de modelos.
        Clasifica como:
        - 'simple': si es un saludo, pregunta frecuente, definición rápida o consulta directa sin lógica compleja y agrega el costo total del uso.
        - 'complex': si involucra diseño de arquitectura, lógica multinivel, algoritmos, depuración de código o análisis profundo y agrega el costo total del uso.`,
        prompt: `Consulta a evaluar: "${query}"`
    });

    return output;
};

function buildSystemPrompt(): string {
    let prompt = SYSTEM_PROMPT;
    if (conversationSummary) {
        prompt += `\n\n[MEMORIA CONSOLIDADA DE LA SESIÓN]:\n${conversationSummary}`;
    }
    return prompt;
};

async function processMessage(userText: string) {
    let start = Date.now()
    recentMessages.push({ role: 'user', content: userText.trim() })

    await compressMessages();

    const classification = await classifyQuery(userText)
    let isComplex        = classification.tier == 'tier-2';
    let complexityReason = classification.reason;
    console.log(`[USUARIO]: ${userText}`);

    const response = await generateText({
        model: isComplex ? heavyModel : fastModel,
        system: buildSystemPrompt(),
        messages: recentMessages,
    });

    recentMessages.push({ role: 'assistant', content: response.text.trim() });
    console.log(`[AGENTE]: ${response.text.trim()}\n\n`);
    let durationMs = Date.now() - start;

    const pricing = {
        'tier-1': { input: 0.10, output: 0.40 },
        'tier-2': { input: 2.50, output: 10.00 }
    }
    type Tier = keyof typeof pricing
    const usedTier: Tier = isComplex ? 'tier-2' : 'tier-1';
    const p = pricing[usedTier]

    const costInput  = ((response.usage.inputTokens ?? 0) / 1_000_000) * p.input
    const costOutput = ((response.usage.outputTokens ?? 0) / 1_000_000) * p.output

    //Costo real
    const realPrice = costInput + costOutput
    // Lo que habría costado sin router
    const baseUSD = ((response.usage.inputTokens ?? 0) / 1_000_000) * pricing['tier-2'].input
    + ((response.usage.outputTokens ?? 0) / 1_000_000) * pricing['tier-2'].output

    totalCostReal        = realPrice;
    totalCostUnoptimized = baseUSD;

    console.log(
        `💵 [COSTE] tier: ${usedTier}`+
        ` | in: ${response.usage.inputTokens} tok` +
        ` | real: $${realPrice.toFixed(6)}` +
        ` | sin optimizar: $${baseUSD.toFixed(6)}`
    );


    console.log(`🤖:::::::::: Duración del proceso de pregunta - respuesta: ${durationMs}`)
    console.log(`🤖:::::::::: Por qué se usó el modelo ${classification.tier}: ${complexityReason}\n\n`);
    

};

async function main() {
    // Primer mensaje:
    await processMessage('Hola, mi nombre es Carlos Mendoza, cliente VIP-4412.');

    // Segundo mensaje:
    await processMessage('Compré una base de datos distribuida y tengo problemas de partición de red Split-Brain en producción.');

    // Tercer mensaje:
    await processMessage('El cluster perdió el quórum de Raft y los nodos no eligen líder. ¿Cómo forzamos la recuperación?');

    // Cuarto mensaje:
    await processMessage('Ya se recuperó el líder. ¿Cuál es el horario del soporte telefónico para seguimiento?');

    // Quinto mensaje:
    await processMessage('¿Recuerdas mi nombre, mi ID de cliente y qué problema crítico tuvimos al inicio?');

    // Logs:
    if (recentMessages.length <= 4) {
        console.log(`🤖:::::::::: La ventana nunca superó el límite! 🥳`);
    } else {
        console.log(`🤖:::::::::: El límite de la ventana está siendo superado 🚨`);
    };

    if (conversationSummary.length > 0) {
        console.log(`🤖:::::::::: La compresión funcionó! 🥳\n\n`);
    } else {
        console.log(`🤖:::::::::: La compresión falló 🚨\n\n`);
    };

};

main().catch(console.error);

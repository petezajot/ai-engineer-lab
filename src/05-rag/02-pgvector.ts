import 'dotenv/config';
import { Pool } from 'pg'; // Importa Pool para administrar un conjunto de conexiones a PostgreSQL
import { google } from '@ai-sdk/google';
import { embedMany } from 'ai'; // Importa embedMany para generar vectores de embeddings en lote

const embeddingModel = google.embeddingModel('gemini-embedding-2'); // Instancia el modelo de embeddings de Google
const db = new Pool({ connectionString: process.env.DATABASE_URL }); // Crea el pool de conexiones usando connectionString de .env

const { rows } = await db.query('SELECT version() AS v'); // Ejecuta una consulta SQL para obtener la versión del motor PostgreSQL
console.log(rows[0].v); // Imprime en consola la versión (alias v) de la primera fila devuelta

// Arreglo de frases de ejemplo que representan documentos o fragmentos de texto
const phrases = [
  'El perro de mi vecino ladra cada mañana cuando el cartero deja las cartas en el portal.',
  'Mi gato duerme ocho horas al día sobre el sofá del salón, junto a la ventana.',
  'El cachorro corre detrás de la pelota por el parque hasta que se queda sin energía.',
  'El banco central subió los tipos de interés medio punto para frenar la inflación.',
  'La hipoteca a tipo fijo sube este mes porque el euríbor cerró en máximos anuales.',
  'El protocolo TCP/IP usa un handshake de tres vías para abrir una conexión.',
];


// Genera los embeddings de todas las frases en un arreglo embeddings
const { embeddings } = await embedMany({
    model: embeddingModel, // Modelo de embeddings a utilizar
    values: phrases, // Textos de entrada a vectorizar
    // Opciones de Google: taskType indica que son documentos a recuperar y outputDimensionality fija 768 dimensiones
    providerOptions: {google: {taskType: 'RETRIEVAL_DOCUMENT', outputDimensionality: 768}},
});

/*for (let i = 0; i < phrases.length; i++) {
    await db.query( // Inserta cada frase y su vector en la tabla chunks
        'INSERT INTO chunks (source, content, embedding) VALUES ($1, $2, $3)', // Consulta parametrizada con marcadores $1, $2, $3
        ['demo.txt', phrases[i], JSON.stringify(embeddings[i])], // source fijo, texto de la frase y vector serializado como JSON
    );
};*/

const question = '¿Cuanto tiempo duerme mi gato?'; // Pregunta o consulta del usuario a buscar en los vectores guardados
// Genera el embedding de la pregunta y extrae el primer vector resultante en la variable q
const { embeddings: [q] } = await embedMany({
    model: embeddingModel, // Mismo modelo para mantener el espacio vectorial compatible
    values: [question], // Arreglo con la pregunta a convertir en vector
    // taskType RETRIEVAL_QUERY optimiza el embedding para búsqueda contra documentos; outputDimensionality mantiene 768
    providerOptions: {google: {taskType: 'RETRIEVAL_QUERY', outputDimensionality: 768}},
})

// Consulta los 3 registros más cercanos en chunks usando el operador de distancia de coseno (<=>) de pgvector
const { rows: hits } = await db.query(
    // Selecciona id, content y la distancia de coseno redondeada a 4 decimales (dist), ordenando de menor a mayor distancia
    `SELECT id, content, round((embedding <=> $1::vector)::numeric, 4) AS dist
    FROM chunks ORDER BY embedding <=> $1::vector LIMIT 3`,
    [JSON.stringify(q)], // Pasa el vector de consulta q como cadena JSON convertida a ::vector en SQL
);
console.log(hits); // Imprime en consola los 3 resultados más cercanos (hits)

// Crea un índice vectorial HNSW si no existe para acelerar búsquedas por similitud de coseno en chunks
await db.query(`CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON chunks
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64)`); // Columna embedding, clase de operador coseno y parámetros HNSW (m: conexiones por nodo; ef_construction: candidatos al construir)


  await db.query(`
  INSERT INTO chunks (source, content, embedding)
  SELECT 'synthetic', 'fila ' || g,
         (SELECT array_agg(random())::vector(768) FROM generate_series(g, g + 767))
  FROM generate_series(1, 10000) g`);
await db.query('ANALYZE chunks');

// Ejecuta EXPLAIN ANALYZE para ver el plan real y tiempos de búsqueda de los 3 vecinos más cercanos al registro id = 2
const plan = await db.query(
  `EXPLAIN ANALYZE SELECT id FROM chunks
   ORDER BY embedding <=> (SELECT embedding FROM chunks WHERE id = 2) LIMIT 3`, // Ordena por distancia de coseno (<=>) contra el vector del id = 2 y toma los 3 primeros
);
console.log(plan.rows.map((r) => r['QUERY PLAN']).join('\n')); // Une cada línea del plan (columna QUERY PLAN de cada fila r) con saltos de línea e imprime

await db.end(); // Cierra todas las conexiones abiertas en el pool de PostgreSQL
# 🚀 AI Engineer Mastery Lab

Laboratorio práctico interactivo para formarse como **Lead / Staff Full-Stack AI Application Engineer**.

## 📚 Módulos del Programa

- [x] **Módulo 01: Inferencia Básica y Structured Outputs** (Zod, Schemas tipados, Manejo de errores).
- [x] **Módulo 02: Tool Calling & Function Calling** (Darle herramientas al modelo, ejecución de código).
- [x] **Módulo 03: Model Context Protocol (MCP)** (Creación de servidores y clientes MCP en TypeScript).
- [x] **Módulo 04: Context Optimization & Prompt Caching** (Manejo de ventanas de contexto, compresión, routing).
- [ ] **Módulo 05: RAG Avanzado con pgvector** (Embeddings, búsqueda vectorial e híbrida).
- [ ] **Módulo 06: Evals & Observabilidad** (Pruebas automatizadas, detección de alucinaciones, LangSmith).
- [ ] **Módulo 07: Agentes Multi-Rol con Human-In-The-Loop** (Workflows autónomos supervisados).
- [ ] **Módulo 08: Generative UI & Streaming en React** (Vercel AI SDK, componentes dinámicos).
- [ ] **Módulo 09: Mobile AI Client** (Swift/iOS & React Native consumiendo agentes en tiempo real).
- [ ] **Módulo 10: Capstone Project** (Sistema Multi-Plataforma Completo).

### 🧭 Plan del Módulo 05 (RAG Avanzado con pgvector)

- [ ] **5.1 Embeddings** — vectores, similitud coseno, asimetría consulta/documento, dimensión y coste → `src/05-rag/01-embeddings.ts`
- [ ] **5.2 Búsqueda vectorial con pgvector** — `vector(n)` vs `halfvec(n)`, operadores `<->` `<#>` `<=>`, HNSW vs IVFFlat, filtros → `src/05-rag/02-pgvector.ts`
- [ ] **5.3 Búsqueda híbrida** — léxica (`tsvector`/BM25) + vectorial, fusión RRF, reranking → `src/05-rag/03-hybrid.ts`
- [ ] **5.4 Desafío** — RAG end-to-end sobre documentos propios → `src/05-rag/challenge.ts`

---

## 🎓 Reglas del Curso (modo aprendizaje)

Este repositorio es material de estudio, no un proyecto de producción. Reglas permanentes de trabajo:

1. **No se modifica código.** El agente actúa como instructor: explica, revisa y guía, pero **no edita** los archivos de `src/` ni ejecuta cambios sobre el código del alumno. El alumno escribe, corre y corrige su propio código.
2. **Se enseña cada tema a detalle.** Cada lección se explica con el *por qué* —modelo mental, trade-offs, costo, latencia y fallos típicos—, no solo con el *cómo*.
3. **Mejores prácticas y estado del arte.** Toda explicación incluye las prácticas recomendadas vigentes y las tendencias nuevas (context engineering, prompt caching con *breakpoints*, model routing/cascading, evals de routers, observabilidad de costos por request).
4. **Diagnóstico, no parche.** Ante un error se explica la causa raíz y se da el razonamiento para que el alumno lo corrija por su cuenta; no se entrega el archivo resuelto.
5. **Verificación honesta.** Se distingue siempre entre «compila / corre» y «se comportó como esperaba»; si algo no se ejecutó, se dice explícitamente.

---
*Diseñado para ingeniería de software de alto impacto.*

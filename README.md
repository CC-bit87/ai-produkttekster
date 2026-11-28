# AI-produkttekster

En lille webapp, der laver danske produkttekster til en webshop ud fra produktdata fra et PIM-system. Hver tekst bliver tjekket automatisk, før den kan godkendes, så der ikke slipper floskler, forkerte længder eller opfundne fakta igennem.

![Skærmbillede af appen](screenshot.png)

**Prøv den:** https://cc-bit87.github.io/ai-produkttekster/ (virker i demo-tilstand uden API-nøgle)

## Hvorfor jeg har lavet den

En webshop med mange tusinde varer har brug for titler, beskrivelser, meta-tekster, alt-tekster og tags til hver eneste vare. Det er et oplagt sted at bruge AI, men AI-tekster har kendte problemer: de bliver for lange, fyldt med ord som "revolutionerende", og nogle gange finder modellen på tal, der ikke passer. Jeg ville vise, hvordan man kan bruge AI til opgaven og samtidig holde kvaliteten oppe.

## Hvad den kan

- Indlæser produktdata som CSV (komma eller semikolon) direkte fra et PIM-eksport.
- Laver titel, kort og lang beskrivelse, meta-beskrivelse til Google, alt-tekst og tags.
- Vælg tone og skriv brandets egen stilguide ind.
- **Kvalitetstjek** af hver tekst: længder, floskler, tankestreger, udråbstegn, om produktnavn og mærke er med, om teksten er på dansk, og om der står tal, som ikke findes i produktdata.
- **Selvrettelse:** Hvis tjekket finder fejl, får modellen én chance til at rette dem med fejllisten som feedback.
- Tekster kan rettes i hånden, og tjekket kører igen med det samme.
- Kun godkendte tekster kan eksporteres som CSV eller JSON, klar til import i PIM.

## Modeller

Vælg under Indstillinger:

| Valg | Hvad det er |
| --- | --- |
| Demo | Ingen AI, skabelon-tekster. Viser hele flowet uden nøgle. |
| OpenRouter | Cloud-modeller fra fx Anthropic, OpenAI og Google med din egen API-nøgle. Nøglen gemmes kun i din browser. |
| Ollama | En lokal model på din egen maskine, så data ikke forlader huset. Start Ollama med `OLLAMA_ORIGINS=*`. |

## Kør den selv

Der er ingen build-trin og ingen afhængigheder.

```bash
npm start      # starter en lokal server på http://localhost:8080
npm test       # kører testene (Node 20+)
```

## Opbygning

| Fil | Indhold |
| --- | --- |
| `app.js` | Brugerflade og flow |
| `llm.js` | Fælles klient til demo, OpenRouter og Ollama, altid med JSON-svar |
| `prompts.js` | Prompt og demo-generator |
| `quality.js` | Regler for kvalitetstjekket |
| `csv.js` | CSV-indlæsning og eksport |
| `tests/` | Tests af kvalitetstjek, CSV og LLM-klient |

Udviklet med Claude Code.

// --- DATA STRUCTURES ---
        
        let currentGrammar = null;
        let conversionSteps = [];

        // Grammar representation: { startSymbol: 'S', productions: [ { lhs: 'S', rhs: ['a', 'B'] }, ... ] }
        
        // --- LOGIC: CONVERSION ENGINE ---

        class Grammar {
            constructor(startSymbol, productions) {
                this.startSymbol = startSymbol;
                this.productions = productions; // Array of { lhs, rhs: Array of symbols }
            }

            clone() {
                return new Grammar(this.startSymbol, this.productions.map(p => ({ lhs: p.lhs, rhs: [...p.rhs] })));
            }
            
            removeDuplicates() {
                const unique = new Set();
                this.productions = this.productions.filter(p => {
                    const key = `${p.lhs}->${p.rhs.join(',')}`;
                    if (unique.has(key)) return false;
                    unique.add(key);
                    return true;
                });
            }

            getNonTerminals() {
                const nts = new Set();
                this.productions.forEach(p => {
                    nts.add(p.lhs);
                    p.rhs.forEach(s => {
                        if (this.isNonTerminal(s)) nts.add(s);
                    });
                });
                return Array.from(nts);
            }

            isNonTerminal(symbol) {
                return /^[A-Z]/.test(symbol); // Uppercase or S0, S1... handled via regex
            }

            isTerminal(symbol) {
                return !this.isNonTerminal(symbol) && symbol !== 'ε';
            }
            
            toString() {
                const grouped = {};
                this.productions.forEach(p => {
                    if (!grouped[p.lhs]) grouped[p.lhs] = [];
                    grouped[p.lhs].push(p.rhs.length === 0 ? 'ε' : p.rhs.join(''));
                });
                return Object.entries(grouped).map(([lhs, rhss]) => `${lhs} -> ${rhss.join(' | ')}`).join('\n');
            }
        }

        // --- STEP 1: START SYMBOL ---
        function step1_StartSymbol(grammar) {
            const before = grammar.clone();
            const changes = [];
            const start = grammar.startSymbol;
            let needsNewStart = false;

            grammar.productions.forEach(p => {
                if (p.rhs.includes(start)) needsNewStart = true;
            });

            if (needsNewStart) {
                const newStart = 'S0';
                // Check if S0 already exists, if so find unique
                let finalNewStart = newStart;
                let i = 0;
                while (grammar.getNonTerminals().includes(finalNewStart)) {
                    finalNewStart = 'S' + (++i);
                }
                
                grammar.productions.unshift({ lhs: finalNewStart, rhs: [start] });
                grammar.startSymbol = finalNewStart;
                changes.push(`Detected start symbol ${start} on RHS. Added new start symbol ${finalNewStart} &rarr; ${start}.`);
            } else {
                changes.push(`Start symbol ${start} does not appear on RHS of any production. No changes needed.`);
            }

            return { title: 'Step 1: Start Symbol check', grammarBefore: before, grammarAfter: grammar.clone(), changes, status: needsNewStart ? 'applied' : 'skipped' };
        }

        // --- STEP 2: REMOVE EPSILON ---
        function getCombinations(arr, k) {
            const result = [];
            function bt(start, cur) {
                if (cur.length === k) { result.push([...cur]); return; }
                for (let i = start; i < arr.length; i++) { cur.push(arr[i]); bt(i + 1, cur); cur.pop(); }
            }
            bt(0, []);
            return result;
        }

        function step2_RemoveEpsilon(grammar) {
            const before = grammar.clone();
            const changes = [];
            const ruleDetails = [];

            // Phase 1: Find nullable variables
            let nullable = new Set();
            grammar.productions.forEach(p => {
                if (p.rhs.length === 0 || p.rhs.join('') === 'ε' || p.rhs.join('') === 'eps' || p.rhs.join('') === 'epsilon') {
                    nullable.add(p.lhs);
                }
            });
            let changed = true;
            while (changed) {
                changed = false;
                grammar.productions.forEach(p => {
                    if (!nullable.has(p.lhs)) {
                        if (p.rhs.length > 0 && p.rhs.every(s => nullable.has(s))) {
                            nullable.add(p.lhs);
                            changed = true;
                        }
                    }
                });
            }

            if (nullable.size === 0) {
                return { title: 'Step 2: Remove Epsilon Productions', grammarBefore: before, grammarAfter: grammar.clone(), changes: ['No epsilon productions found.'], status: 'skipped', ruleDetails: [] };
            }

            changes.push(`Nullable variables found: {${Array.from(nullable).join(', ')}}`);

            // Phase 2: Generate grouped combinations
            let newProductions = [];
            grammar.productions.forEach(p => {
                const isEps = p.rhs.length === 0 || p.rhs.join('') === 'ε' || p.rhs.join('') === 'eps' || p.rhs.join('') === 'epsilon';
                if (isEps) {
                    ruleDetails.push({ lhs: p.lhs, originalRhs: 'ε', isEpsilonRule: true, nullablePositions: [], groups: [], finalProductions: [] });
                    return;
                }
                const rhs = p.rhs;
                const nullIdx = [];
                const symCount = {};
                const posLabels = [];
                rhs.forEach((s, idx) => {
                    if (nullable.has(s)) {
                        symCount[s] = (symCount[s] || 0) + 1;
                        nullIdx.push(idx);
                        posLabels.push(s + '[' + symCount[s] + ']');
                    }
                });
                if (nullIdx.length === 0) {
                    newProductions.push(p);
                    ruleDetails.push({ lhs: p.lhs, originalRhs: rhs.join(''), isEpsilonRule: false, nullablePositions: [], groups: [], finalProductions: [rhs.join('')] });
                    return;
                }
                const n = nullIdx.length;
                const detail = { lhs: p.lhs, originalRhs: rhs.join(''), isEpsilonRule: false, nullablePositions: posLabels, groups: [], finalProductions: [rhs.join('')] };
                newProductions.push(p);
                for (let rc = 1; rc <= n; rc++) {
                    const group = { count: rc, total: getCombinations(nullIdx, rc).length, combos: [] };
                    const combos = getCombinations(nullIdx, rc);
                    combos.forEach(combo => {
                        const rem = new Set(combo);
                        const res = [];
                        rhs.forEach((s, idx) => { if (!rem.has(idx)) res.push(s); });
                        const resStr = res.join('');
                        if (res.length === 0 || resStr === '') {
                            group.combos.push({ rhs: 'ε', skipped: true, reason: 'result is ε' });
                            return;
                        }
                        if (detail.finalProductions.includes(resStr)) {
                            group.combos.push({ rhs: resStr, skipped: true, reason: 'duplicate' });
                            return;
                        }
                        group.combos.push({ rhs: resStr, skipped: false });
                        detail.finalProductions.push(resStr);
                        newProductions.push({ lhs: p.lhs, rhs: res });
                    });
                    detail.groups.push(group);
                }
                ruleDetails.push(detail);
            });

            grammar.productions = newProductions;
            grammar.removeDuplicates();
            changes.push('Generated all grouped combinations and removed ε-productions.');

            return { title: 'Step 2: Remove Epsilon Productions', grammarBefore: before, grammarAfter: grammar.clone(), changes, status: 'applied', ruleDetails };
        }

        // --- STEP 3: REMOVE UNIT PRODUCTIONS ---
        function step3_RemoveUnit(grammar) {
            const before = grammar.clone();
            const changes = [];
            
            const nts = grammar.getNonTerminals();
            const unitPairs = [];

            // Helper to get unit productions
            const findUnits = () => {
                const units = [];
                grammar.productions.forEach(p => {
                    if (p.rhs.length === 1 && grammar.isNonTerminal(p.rhs[0])) {
                        units.push({ lhs: p.lhs, rhs: p.rhs[0] });
                    }
                });
                return units;
            };

            let currentUnits = findUnits();
            if (currentUnits.length === 0) {
                return { title: 'Step 3: Remove Unit Productions', grammarBefore: before, grammarAfter: grammar.clone(), changes: ['No unit productions found.'], status: 'skipped' };
            }

            // Build Unit Sets for each NT
            const unitSets = {};
            nts.forEach(nt => {
                const closure = new Set([nt]);
                let changed = true;
                while (changed) {
                    changed = false;
                    grammar.productions.forEach(p => {
                        if (p.rhs.length === 1 && grammar.isNonTerminal(p.rhs[0])) {
                            if (closure.has(p.lhs) && !closure.has(p.rhs[0])) {
                                closure.add(p.rhs[0]);
                                changed = true;
                                unitPairs.push(`${p.lhs} &rarr; ${p.rhs[0]}`);
                            }
                        }
                    });
                }
                unitSets[nt] = closure;
            });

            changes.push(`Unit dependencies found: ${Array.from(new Set(unitPairs)).join(', ')}`);

            const newProductions = [];
            // For each NT A, and each B such that A ->* B
            // add all non-unit productions of B as productions of A
            nts.forEach(A => {
                unitSets[A].forEach(B => {
                    grammar.productions.forEach(p => {
                        if (p.lhs === B) {
                            const isUnit = p.rhs.length === 1 && grammar.isNonTerminal(p.rhs[0]);
                            if (!isUnit) {
                                newProductions.push({ lhs: A, rhs: [...p.rhs] });
                            }
                        }
                    });
                });
            });

            grammar.productions = newProductions;
            grammar.removeDuplicates();
            changes.push('Replaced unit chains with direct productions.');

            return { title: 'Step 3: Remove Unit Productions', grammarBefore: before, grammarAfter: grammar.clone(), changes, status: 'applied' };
        }

        // --- STEP 4: REMOVE USELESS SYMBOLS ---
        function step4_RemoveUseless(grammar) {
            const before = grammar.clone();
            const changes = [];
            
            // 4a. Generating Symbols
            const generating = new Set();
            // Terminals are always generating strings of terminals
            // But here we need variable that can derive terminal string
            
            let changed = true;
            while (changed) {
                changed = false;
                grammar.productions.forEach(p => {
                    if (!generating.has(p.lhs)) {
                        const allGen = p.rhs.every(s => !grammar.isNonTerminal(s) || generating.has(s));
                        if (allGen) {
                            generating.add(p.lhs);
                            changed = true;
                        }
                    }
                });
            }

            const allNTs = grammar.getNonTerminals();
            const nonGenerating = allNTs.filter(nt => !generating.has(nt));
            
            if (nonGenerating.length > 0) {
                changes.push(`Non-generating symbols removed: {${nonGenerating.join(', ')}}`);
                grammar.productions = grammar.productions.filter(p => {
                    return generating.has(p.lhs) && p.rhs.every(s => !grammar.isNonTerminal(s) || generating.has(s));
                });
            } else {
                changes.push('All symbols are generating.');
            }

            // 4b. Reachable Symbols
            const reachable = new Set([grammar.startSymbol]);
            changed = true;
            while (changed) {
                changed = false;
                grammar.productions.forEach(p => {
                    if (reachable.has(p.lhs)) {
                        p.rhs.forEach(s => {
                            if (grammar.isNonTerminal(s) && !reachable.has(s)) {
                                reachable.add(s);
                                changed = true;
                            }
                        });
                    }
                });
            }

            const currentNTs = grammar.getNonTerminals();
            const unreachable = currentNTs.filter(nt => !reachable.has(nt));

            if (unreachable.length > 0) {
                changes.push(`Unreachable symbols removed: {${unreachable.join(', ')}}`);
                grammar.productions = grammar.productions.filter(p => reachable.has(p.lhs));
            } else {
                changes.push('All symbols are reachable from start.');
            }

            const status = (nonGenerating.length > 0 || unreachable.length > 0) ? 'applied' : 'skipped';
            return { title: 'Step 4: Remove Useless Symbols', grammarBefore: before, grammarAfter: grammar.clone(), changes, status };
        }

        // --- STEP 5: CNF TRANSFORMATION ---
        function step5_CNF(grammar) {
            const before = grammar.clone();
            const changes = [];
            
            const registry = {}; 
            const substitutionsTable = []; 
            
            // New variable allocation
            const allUsedVars = new Set();
            grammar.getNonTerminals().forEach(v => allUsedVars.add(v));
            grammar.productions.forEach(p => {
                p.rhs.forEach(s => allUsedVars.add(s));
            });

            const requestVar = (content, type, reason) => {
                if (registry[content]) {
                    return { name: registry[content], reused: true };
                }
                
                let name = '';
                for(let i = 0; i < 26; i++) {
                    const char = String.fromCharCode(65 + i); // A-Z
                    if (!allUsedVars.has(char)) {
                        name = char;
                        break;
                    }
                }
                if (!name) {
                    let i = 1;
                    while(allUsedVars.has('V' + i) || allUsedVars.has('X' + i)) i++;
                    name = 'V' + i;
                }
                
                allUsedVars.add(name);
                registry[content] = name;
                substitutionsTable.push({ variable: name, terminal: content, type, reason });
                return { name, reused: false };
            };

            // Phase 1: Terminal replacement for mixed RHS (length >= 2)
            let intermediateProductions = [];
            
            grammar.productions.forEach(p => {
                const originalRuleStr = `${p.lhs} → ${p.rhs.join('')}`;
                
                if (p.rhs.length === 1 && grammar.isTerminal(p.rhs[0])) {
                    intermediateProductions.push(p);
                    return;
                }
                if (p.rhs.length === 2 && p.rhs.every(s => !grammar.isTerminal(s))) {
                    intermediateProductions.push(p);
                    return;
                }

                let hasTerminal = p.rhs.some(s => grammar.isTerminal(s));
                let currentRhs = p.rhs;
                let step1Str = '';
                let termSubs = [];

                if (hasTerminal) {
                    currentRhs = p.rhs.map(s => {
                        if (grammar.isTerminal(s)) {
                            const vInfo = requestVar(s, 'Terminal', `terminal '${s}' in mixed RHS`);
                            const v = vInfo.name;
                            termSubs.push(`${v}→${s}${vInfo.reused ? ' (reused)' : ''}`);
                            return v;
                        }
                        return s;
                    });
                    
                    const subInfo = [...new Set(termSubs)].join(', ');
                    step1Str = `Step 1 (replace terminals): ${p.lhs} → ${currentRhs.join('')} { ${subInfo} }`;
                }

                intermediateProductions.push({ originalLhs: p.lhs, rhs: currentRhs, originalRuleStr, step1Str });
            });

            // Phase 2: Binary splitting (length >= 3)
            let finalProductions = [];

            intermediateProductions.forEach(p => {
                if (!p.originalRuleStr) {
                    // Was untouched
                    finalProductions.push(p);
                    return;
                }

                let currentRhs = [...p.rhs];
                let currentLhs = p.originalLhs;

                if (currentRhs.length <= 2) {
                    finalProductions.push({ lhs: currentLhs, rhs: currentRhs });
                    if (p.step1Str) {
                        changes.push(`<div class="font-mono text-sm text-slate-200 mt-2">${p.originalRuleStr}</div><div class="ml-4 text-blue-300 text-sm font-mono mt-1 border-l-2 border-blue-500/30 pl-3">${p.step1Str}</div>`);
                    }
                } else {
                    const steps = [];
                    const breakMap = [];

                    while (currentRhs.length > 2) {
                        const firstTwo = [currentRhs[0], currentRhs[1]];
                        const pairStr = firstTwo.join('');
                        const vInfo = requestVar(pairStr, 'Binary Split', `first occurrence of pair ${pairStr}`);
                        const varName = vInfo.name;
                        
                        finalProductions.push({ lhs: varName, rhs: firstTwo });
                        breakMap.push(`${varName} → ${pairStr}${vInfo.reused ? ' (reused)' : ''}`);
                        
                        currentRhs = [varName, ...currentRhs.slice(2)];
                    }
                    
                    finalProductions.push({ lhs: currentLhs, rhs: currentRhs });
                    breakMap.push(`${currentLhs} → ${currentRhs.join('')}`);
                    
                    let htmlChange = `<div class="font-mono text-sm text-slate-200 mt-2">${p.originalRuleStr}</div><div class="ml-4 border-l-2 border-indigo-500/30 pl-3">`;
                    if (p.step1Str) {
                        htmlChange += `<div class="text-blue-300 text-sm font-mono mt-1">${p.step1Str}</div>`;
                    }
                    htmlChange += `<div class="text-indigo-300 text-sm font-mono mt-1">Step 2 (break binary): { ${breakMap.join(', ')} }</div></div>`;
                    changes.push(htmlChange);
                }
            });

            // Add original terminal rules (X -> a) back
            Object.entries(registry).forEach(([content, vName]) => {
                if (content.length === 1 && grammar.isTerminal(content)) {
                    finalProductions.push({ lhs: vName, rhs: [content] });
                }
            });

            grammar.productions = finalProductions;
            grammar.removeDuplicates();

            return { 
                title: 'Step 5: CNF Transformation', 
                grammarBefore: before, 
                grammarAfter: grammar.clone(), 
                changes: changes.length > 0 ? changes : ['No changes were necessary.'], 
                status: changes.length > 0 ? 'applied' : 'skipped',
                substitutions: substitutionsTable
            };
        }

        // --- PARSING & UI ---

        function parseGrammar(text) {
            const lines = text.split('\n').map(l => l.trim()).filter(l => l && l.includes('->'));
            if (lines.length === 0) return null;

            const productions = [];
            let startSymbol = null;

            lines.forEach((line, index) => {
                const [lhsPart, rhsPart] = line.split('->').map(s => s.trim());
                if (index === 0) startSymbol = lhsPart;

                const rhsAlternatives = rhsPart.split('|').map(s => s.trim());
                rhsAlternatives.forEach(alt => {
                    // Split alt into symbols. 
                    // Simple logic: Uppercase followed by optional digits is NT, single lowercase is T
                    // But prompt says: "uppercase non-terminals, lowercase terminals"
                    // Handle multi-char NTs if they exist (S0 etc)
                    
                    const symbols = [];
                    let i = 0;
                    while (i < alt.length) {
                        if (alt[i] === ' ') { i++; continue; }
                        
                        // Check for epsilon variations
                        if (alt.substring(i).startsWith('epsilon')) { symbols.push('ε'); i += 7; continue; }
                        if (alt.substring(i).startsWith('eps')) { symbols.push('ε'); i += 3; continue; }
                        if (alt.substring(i).startsWith('ε')) { symbols.push('ε'); i += 1; continue; }
                        
                        // NT: Single uppercase letter only (digits 0-9 are terminals)
                        let match = alt.substring(i).match(/^[A-Z]/);
                        if (match) {
                            symbols.push(match[0]);
                            i += match[0].length;
                        } else {
                            // Terminal
                            symbols.push(alt[i]);
                            i++;
                        }
                    }
                    productions.push({ lhs: lhsPart, rhs: symbols });
                });
            });

            return new Grammar(startSymbol, productions);
        }

        function insertSymbol(inputId, symbol) {
            const el = document.getElementById(inputId);
            if (!el) return;
            el.focus();
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const before = el.value.substring(0, start);
            const after = el.value.substring(end);
            el.value = before + symbol + after;
            const newPos = start + symbol.length;
            el.setSelectionRange(newPos, newPos);
            el.focus();
        }

        function loadExample() {
            document.getElementById('rules-input').value = "S -> aB | bA\nA -> a | aS | bAA\nB -> b | bS | aBB";
        }

        function resetApp() {
            document.getElementById('rules-input').value = '';
            conversionSteps = [];
            document.getElementById('flow-section').classList.add('hidden');
            document.getElementById('steps-container').innerHTML = '';
            document.getElementById('copy-container').classList.add('hidden');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function startConversionFromText() {
            const text = document.getElementById('rules-input').value;
            const grammar = parseGrammar(text);
            if (!grammar) {
                alert("Invalid grammar format. Use: S -> aB | bA");
                return;
            }
            runConversion(grammar);
        }

        function runConversion(grammar) {
            console.log("Starting conversion for:", grammar.toString());
            conversionSteps = [];
            
            let g = grammar.clone();
            
            const s1 = step1_StartSymbol(g);
            conversionSteps.push(s1);
            g = s1.grammarAfter.clone();

            const s2 = step2_RemoveEpsilon(g);
            conversionSteps.push(s2);
            g = s2.grammarAfter.clone();

            const s3 = step3_RemoveUnit(g);
            conversionSteps.push(s3);
            g = s3.grammarAfter.clone();

            const s4 = step4_RemoveUseless(g);
            conversionSteps.push(s4);
            g = s4.grammarAfter.clone();

            const s5 = step5_CNF(g);
            conversionSteps.push(s5);
            g = s5.grammarAfter.clone();

            console.log("Conversion complete.");
            renderFlowDiagram();
            renderStepCards();
            
            document.getElementById('flow-section').classList.remove('hidden');
            document.getElementById('copy-container').classList.remove('hidden');
            
            // Scroll to flow diagram
            setTimeout(() => {
                document.getElementById('flow-section').scrollIntoView({ behavior: 'smooth' });
            }, 100);
        }

        // --- RENDERING ---

        function renderFlowDiagram() {
            const container = document.getElementById('flow-diagram-container');
            const steps = ["Start Symbol", "Epsilon", "Unit", "Useless", "CNF", "Final"];
            
            const nodeWidth = 140;
            const spacing = 100;
            const totalWidth = (steps.length * nodeWidth) + ((steps.length - 1) * spacing);
            
            let svg = `<svg width="${totalWidth}" height="140" viewBox="0 0 ${totalWidth} 140" class="mx-auto">`;
            
            // Draw Arrows
            for (let i = 0; i < steps.length - 1; i++) {
                const x1 = i * (nodeWidth + spacing) + nodeWidth;
                const x2 = (i + 1) * (nodeWidth + spacing);
                const y = 70;
                
                let color = "#334155"; // Default grey
                // If previous step finished, arrow is green/blue
                const stepIdx = i;
                if (stepIdx < conversionSteps.length) {
                    const status = conversionSteps[stepIdx].status;
                    if (status === 'applied') color = "#10b981";
                    else if (status === 'skipped') color = "#94a3b8";
                    else if (status === 'active') color = "#3b82f6";
                }

                svg += `
                    <defs>
                      <marker id="arrowhead-${i}" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
                        <polygon points="0 0, 10 3.5, 0 7" fill="${color}" />
                      </marker>
                    </defs>
                    <line x1="${x1 + 10}" y1="${y}" x2="${x2 - 15}" y2="${y}" stroke="${color}" stroke-width="3" marker-end="url(#arrowhead-${i})" />
                `;
            }

            // Draw Nodes
            steps.forEach((name, i) => {
                const x = i * (nodeWidth + spacing);
                const y = 70;
                
                let bgColor = "#1e293b";
                let textColor = "#94a3b8";
                let borderColor = "#334155";
                let badge = "";

                if (i < conversionSteps.length) {
                    const step = conversionSteps[i];
                    if (step.status === 'applied') {
                        bgColor = "#064e3b";
                        borderColor = "#10b981";
                        textColor = "#ecfdf5";
                    } else if (step.status === 'skipped') {
                        bgColor = "#0f172a";
                        borderColor = "#475569";
                        textColor = "#94a3b8";
                    }
                } else if (i === 5) {
                    // Final CNF node
                    bgColor = "#1e3a8a";
                    borderColor = "#3b82f6";
                    textColor = "#eff6ff";
                }

                svg += `
                    <g cursor="pointer" onclick="scrollToStep(${i})">
                        <rect x="${x}" y="${y - 40}" width="${nodeWidth}" height="80" rx="40" fill="${bgColor}" stroke="${borderColor}" stroke-width="3" />
                        <text x="${x + nodeWidth/2}" y="${y + 5}" font-family="Inter" font-size="14" font-weight="600" fill="${textColor}" text-anchor="middle">${name}</text>
                    </g>
                `;
            });

            svg += `</svg>`;
            container.innerHTML = svg;
        }

        function renderStepCards() {
            const container = document.getElementById('steps-container');
            container.innerHTML = '';

            conversionSteps.forEach((step, index) => {
                const card = document.createElement('div');
                card.id = `step-card-${index}`;
                card.className = 'step-card p-8 rounded-3xl space-y-6 scroll-mt-24';
                
                const statusBadge = step.status === 'applied' 
                    ? '<span class="px-3 py-1 bg-green-900/50 text-green-400 border border-green-800 rounded-full text-xs font-bold uppercase tracking-wider">Applied</span>'
                    : '<span class="px-3 py-1 bg-slate-800 text-slate-400 border border-slate-700 rounded-full text-xs font-bold uppercase tracking-wider">Skipped</span>';

                card.innerHTML = `
                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700 pb-6">
                        <div>
                            <div class="flex items-center gap-3 mb-1">
                                <span class="w-8 h-8 flex items-center justify-center bg-blue-600 rounded-full text-white font-bold text-sm leading-none">${index + 1}</span>
                                <h3 class="text-2xl font-bold text-slate-100">${step.title}</h3>
                            </div>
                            <p class="text-slate-400 max-w-2xl mt-2">${getStepDescription(index)}</p>
                        </div>
                        <div>${statusBadge}</div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div>
                            <h4 class="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <div class="w-2 h-2 bg-slate-500 rounded-full"></div> Grammar Before
                            </h4>
                            <div class="bg-slate-900/50 rounded-xl p-4 font-mono text-sm border border-slate-800 max-h-64 overflow-y-auto">
                                ${formatGrammarTable(step.grammarBefore, step.grammarAfter, 'before')}
                            </div>
                        </div>
                        <div>
                            <h4 class="text-xs font-bold text-blue-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <div class="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div> Grammar After
                            </h4>
                            <div class="bg-slate-900 rounded-xl p-4 font-mono text-sm border border-blue-900/30 max-h-64 overflow-y-auto">
                                ${formatGrammarTable(step.grammarAfter, step.grammarBefore, 'after')}
                            </div>
                        </div>
                    </div>

                    <div class="bg-slate-800/50 p-6 rounded-2xl border border-slate-700">
                        <h4 class="text-sm font-bold text-slate-300 mb-4">What Changed:</h4>
                        <ul class="space-y-3 mb-6">
                            ${step.changes.map(c => `
                                <li class="flex items-start gap-3 text-slate-300">
                                    <svg class="mt-1 flex-shrink-0 text-blue-400" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                    <span>${c}</span>
                                </li>
                            `).join('')}
                        </ul>

                        ${index === 1 && step.ruleDetails && step.ruleDetails.length > 0 ? `
                        <div class="mt-6 pt-6 border-t border-slate-700 space-y-4">
                            <h4 class="text-sm font-bold text-slate-300 mb-4 uppercase tracking-widest text-center">Detailed Rule-by-Rule Breakdown</h4>
                            ${step.ruleDetails.map(d => {
                                if (d.isEpsilonRule) {
                                    return '<div class="bg-slate-900/50 rounded-xl border border-red-800/30 overflow-hidden"><div class="px-5 py-3 bg-red-900/20 border-b border-red-800/30 flex items-center justify-between"><h5 class="font-mono font-bold text-red-400">Rule: ' + d.lhs + ' &rarr; ε</h5><span class="text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded-full border border-red-500/20 font-bold uppercase">Removed</span></div><div class="p-4 text-sm text-slate-400">This ε-production is removed entirely.</div></div>';
                                }
                                if (d.nullablePositions.length === 0) {
                                    return '<div class="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden"><div class="px-5 py-3 bg-slate-800/50 border-b border-slate-700"><h5 class="font-mono font-bold text-slate-200">Rule: ' + d.lhs + ' &rarr; ' + d.originalRhs + '</h5></div><div class="p-4 text-sm text-slate-400">No nullable variables — unchanged.</div></div>';
                                }
                                let groupsH = d.groups.map(g => {
                                    let combosH = g.combos.map(c => c.skipped ? '<span class="px-2 py-1 bg-slate-800 text-slate-600 rounded font-mono text-sm border border-slate-700 line-through" title="' + c.reason + '">' + c.rhs + '</span>' : '<span class="px-2 py-1 bg-emerald-500/10 text-emerald-300 rounded font-mono text-sm border border-emerald-500/20">' + c.rhs + '</span>').join(' ');
                                    return '<div class="ml-4"><div class="text-xs text-emerald-500/80 uppercase tracking-widest mb-2 font-semibold">Substitute ' + g.count + ' at a time (C(' + d.nullablePositions.length + ',' + g.count + ') = ' + g.total + '):</div><div class="flex flex-wrap gap-2">' + combosH + '</div></div>';
                                }).join('');
                                return '<div class="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden"><div class="px-5 py-3 bg-slate-800/50 border-b border-slate-700 flex items-center justify-between"><h5 class="font-mono font-bold text-slate-200">Rule: ' + d.lhs + ' &rarr; ' + d.originalRhs + '</h5><span class="text-xs text-slate-500">' + d.nullablePositions.length + ' nullable pos.</span></div><div class="p-5 space-y-4"><div class="flex flex-wrap items-center gap-2"><span class="text-xs text-slate-500 uppercase tracking-widest">Nullable occurrences:</span><span class="text-blue-400 font-mono font-bold text-sm">' + d.nullablePositions.join(', ') + '</span></div><div class="text-xs text-slate-400 font-mono">Original (keep all): ' + d.originalRhs + ' ✓</div>' + groupsH + '<div class="pt-3 border-t border-slate-700"><span class="text-xs text-blue-400 uppercase tracking-widest font-bold">Final: </span><span class="font-mono text-sm text-slate-200">' + d.lhs + ' &rarr; ' + d.finalProductions.join(' | ') + '</span></div></div></div>';
                            }).join('')}
                        </div>
                        ` : ''}

                        ${index === 4 && step.substitutions && step.substitutions.length > 0 ? `
                        <div class="mt-8 pt-6 border-t border-slate-700">
                            <h4 class="text-sm font-bold text-slate-300 mb-4 uppercase tracking-widest text-center">New Variable Summary Table</h4>
                            <div class="max-w-md mx-auto overflow-hidden rounded-xl border border-slate-700 shadow-xl">
                                <table class="w-full text-center border-collapse">
                                    <thead class="bg-slate-700/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th class="py-3 font-semibold border-r border-slate-700">New Var</th>
                                            <th class="py-3 font-semibold border-r border-slate-700 text-pink-400">Replaces</th>
                                            <th class="py-3 font-semibold border-r border-slate-700 text-slate-300">Type</th>
                                            <th class="py-3 font-semibold text-slate-300">Reason</th>
                                        </tr>
                                    </thead>
                                    <tbody class="text-slate-200">
                                        ${step.substitutions.map(sub => `
                                            <tr class="border-t border-slate-700 hover:bg-slate-700/30 transition-colors">
                                                <td class="py-3 font-bold text-blue-400 border-r border-slate-700 font-mono">${sub.variable}</td>
                                                <td class="py-3 font-mono text-pink-400 font-bold border-r border-slate-700">${sub.terminal}</td>
                                                <td class="py-3 px-4 text-xs text-slate-400 border-r border-slate-700 text-center">${sub.type}</td>
                                                <td class="py-3 px-4 text-xs text-slate-400 italic text-left">${sub.reason}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                `;
                container.appendChild(card);
            });

            // Add Final CNF Card
            const finalGrammar = conversionSteps[conversionSteps.length - 1].grammarAfter;
            const finalCard = document.createElement('div');
            finalCard.id = `step-card-5`;
            finalCard.className = 'bg-gradient-to-br from-indigo-900/40 to-blue-900/40 border border-blue-700/50 p-10 rounded-3xl space-y-8 scroll-mt-24';
            finalCard.innerHTML = `
                <div class="text-center">
                    <div class="inline-flex p-4 bg-blue-600/20 rounded-2xl mb-6 text-blue-400">
                        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    </div>
                    <h3 class="text-3xl font-black text-white mb-2">Final Chomsky Normal Form</h3>
                    <p class="text-blue-200 opacity-80">The grammar is now fully converted and optimized.</p>
                </div>

                <div class="bg-slate-900 p-8 rounded-2xl border border-white/5 shadow-2xl relative group">
                    <pre class="text-xl md:text-2xl font-mono text-blue-300 whitespace-pre-wrap leading-relaxed">${formatFinalString(finalGrammar)}</pre>
                    <button onclick="copyToClipboard()" class="absolute top-4 right-4 p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition-all opacity-0 group-hover:opacity-100">
                         <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    </button>
                </div>
                
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div class="bg-blue-800/30 p-4 rounded-xl border border-blue-700/30">
                        <span class="text-xs font-bold text-blue-400 uppercase tracking-widest block mb-1">Total Variables</span>
                        <span class="text-2xl font-bold text-white">${finalGrammar.getNonTerminals().length}</span>
                     </div>
                     <div class="bg-blue-800/30 p-4 rounded-xl border border-blue-700/30">
                        <span class="text-xs font-bold text-blue-400 uppercase tracking-widest block mb-1">Total Rules</span>
                        <span class="text-2xl font-bold text-white">${finalGrammar.productions.length}</span>
                     </div>
                </div>
            `;
            container.appendChild(finalCard);
        }

        function formatGrammarTable(grammar, otherGrammar, mode = 'after') {
            const grouped = {};
            grammar.productions.forEach(p => {
                if (!grouped[p.lhs]) grouped[p.lhs] = [];
                grouped[p.lhs].push(p.rhs.length === 0 ? 'ε' : p.rhs.join(''));
            });

            const otherGrouped = {};
            if (otherGrammar) {
                otherGrammar.productions.forEach(p => {
                    if (!otherGrouped[p.lhs]) otherGrouped[p.lhs] = [];
                    otherGrouped[p.lhs].push(p.rhs.length === 0 ? 'ε' : p.rhs.join(''));
                });
            }

            let html = '<table class="w-full text-left">';
            Object.entries(grouped).forEach(([lhs, rhss]) => {
                const otherRhss = otherGrouped[lhs] || [];
                
                const isEntirelyRemoved = mode === 'before' && !otherGrouped[lhs];
                const isEntirelyNew = mode === 'after' && !otherGrouped[lhs];
                
                let rowClass = isEntirelyRemoved ? 'bg-red-500/10' : (isEntirelyNew ? 'bg-blue-500/10' : '');

                html += `<tr class="${rowClass}"><td class="pb-1 pr-4 align-top"><span class="non-terminal ${isEntirelyRemoved ? 'text-red-400' : (isEntirelyNew ? 'text-blue-400' : '')}">${lhs}</span></td><td class="pb-1 ${isEntirelyRemoved ? 'text-red-500' : 'text-slate-500'} pr-4 align-top">→</td><td class="pb-1">`;
                
                rhss.forEach((rhsStr, i) => {
                    let spanClass = '';
                    if (mode === 'before' && !otherRhss.includes(rhsStr)) {
                        spanClass = 'text-red-400 line-through opacity-80';
                    } else if (mode === 'after' && !otherRhss.includes(rhsStr)) {
                        spanClass = isEntirelyNew ? 'text-blue-300 font-bold' : 'text-green-400 font-bold';
                    }
                    
                    html += `<span class="${spanClass}">${rhsStr}</span>`;
                    if (i < rhss.length - 1) html += ` <span class="text-slate-600">|</span> `;
                });
                
                html += `</td></tr>`;
            });
            html += '</table>';
            return html;
        }

        function formatFinalString(grammar) {
            const grouped = {};
            grammar.productions.forEach(p => {
                if (!grouped[p.lhs]) grouped[p.lhs] = [];
                grouped[p.lhs].push(p.rhs.length === 0 ? 'ε' : p.rhs.join(' '));
            });
            return Object.entries(grouped).map(([lhs, rhss]) => `${lhs} -> ${rhss.join(' | ')}`).join('\n');
        }

        function getStepDescription(index) {
            const desc = [
                "Step 1 ensures that the start symbol never appears on the right-hand side of any production. If it does, a new start symbol (S0) is introduced pointing to S.",
                "Step 2 removes rules that produce an empty string (ε). For every rule containing a nullable variable, we create additional rules that account for every possibility of that variable vanishing.",
                "Step 3 eliminates 'unit' productions (A &rarr; B) where one non-terminal directly produces another. These add unnecessary complexity without context.",
                "Step 4 removes symbols that either cannot derive any string of terminals (non-generating) or cannot be reached from the start symbol (non-reachable).",
                "The final step ensures all rules fit the CNF format: A &rarr; BC or A &rarr; a. It introduces intermediate variables for terminals in mixed strings and cascades long non-terminal sequences."
            ];
            return desc[index];
        }

        function scrollToStep(index) {
            const id = index === 5 ? 'step-card-5' : `step-card-${index}`;
            const element = document.getElementById(id);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth' });
                element.classList.add('ring-2', 'ring-blue-500');
                setTimeout(() => element.classList.remove('ring-2', 'ring-blue-500'), 2000);
            }
        }

        function scrollToTop() {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function copyToClipboard() {
            const finalGrammar = conversionSteps[conversionSteps.length - 1].grammarAfter;
            const text = formatFinalString(finalGrammar);
            navigator.clipboard.writeText(text).then(() => {
                alert("CNF Grammar copied to clipboard!");
            });
        }

        // Initialized
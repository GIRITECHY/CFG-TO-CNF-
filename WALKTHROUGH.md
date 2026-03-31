# CFG &rarr; CNF Converter - Project Walkthrough

This project provides a professional, step-by-step tool for converting Context-Free Grammars (CFG) into Chomsky Normal Form (CNF). It is designed for live demonstrations in academic settings, featuring a modern dark theme and comprehensive visualization of each transformation step.

## 🚀 Key Features

- **Dual Input Methods**:
  - **Text Box**: Rapidly paste or type grammar rules in standard `S -> aB | bA` format.
  - **UI Builder**: Add rules via an interactive form with live previews and delete options.
- **5-Step Conversion Engine**: Implements the standard transformation algorithm with intermediate state tracking.
- **Interactive Flow Diagram**: A horizontal SVG diagram showing the progress from Step 1 to the final result.
- **Detailed Step Cards**: For each step, see a clear explanation, "Before" vs "After" grammar tables (with changes highlighted), and a summary of specific actions.
- **Example Loader**: Instant demo capability with a classic CFG example.
- **Utility Tools**: Copy the final CNF to clipboard, reset the session, and smooth navigation.

---

## ⚙️ The Conversion Journey

The converter follows 5 strict academic steps to reach Chomsky Normal Form:

### **Step 1: Start Symbol Check**
Ensures the start symbol ($S$) does not appear on the RHS. If it does, a new start symbol $S_0$ is introduced ($S_0 \to S$) to prevent cycles back to the absolute start.

### **Step 2: Remove Epsilon Productions ($\epsilon$)**
Identifies all "nullable" variables. Removes rules like $A \to \epsilon$ and generates all possible combinations for rules containing these variables.

### **Step 3: Remove Unit Productions**
Eliminates rules of the form $A \to B$ (where $B$ is a single non-terminal). It calculates the transitive closure of unit dependencies and replaces them with the actual derived productions.

### **Step 4: Remove Useless Symbols**
- **Generating**: Removes variables that can never derive a terminal string.
- **Reachable**: Removes variables that cannot be reached from the start symbol.

### **Step 5: Eliminate Mixed & Long RHS (Refined)**
The final transformation ensures all rules meet the CNF standard:
- **Terminal Elimination**: Any production with RHS length $\ge 2$ containing terminals (mixed or purely terminals) has its terminals replaced with unique variables (e.g., $T_a, T_b$).
- **Substitution Detail**: Every rewritten rule shows exactly which substitution was used in the format `{ T -> a }`.
- **Unique Mapping**: Variables are reused for the same terminal to maintain a clean grammar.
- **Binary Splitting**: Cascades rules with $\ge 3$ symbols into binary productions using intermediate variables.
- **Summary Table**: Provides a clear map of all new variables introduced and the terminals they replace.

---

## 🎨 Visual Aesthetics & Tech Stack

- **Styling**: Built with **Tailwind CSS** (via CDN) for a premium, low-latency dark mode experience (#0f172a / #1e293b).
- **Icons**: Custom SVG icons for high fidelity.
- **Typography**: Uses the **Inter** font family for maximum readability.
- **Architecture**: Pure **Vanilla JavaScript** (ES6+) for the conversion logic, ensuring zero external dependencies and peak performance during local execution.

---

## 🛠️ Usage Instructions

1. **Open** `index.html` in any modern web browser.
2. **Input** your grammar using either the "Text Box" or "UI Builder" tabs.
3. **Click** "Parse & Start Conversion".
4. **Explore** the flow diagram and step cards to understand exactly how your grammar was transformed.
5. **Copy** the final CNF using the floating green button at the bottom right.

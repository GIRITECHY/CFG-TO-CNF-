# CFG to CNF Converter

## Project Overview
This project is an advanced, visually interactive web application that converts Context-Free Grammars (CFG) into Chomsky Normal Form (CNF) using a rigorous, step-by-step academic algorithm. It visually guides users through the entire 5-step transformation process, breaking down complex rule modifications with clear before-and-after grammar tables, step-specific summary details, and dynamically generated summary tables for variable reallocation.

## Folder Structure
```text
CFG to CNF/
├── index.html       # The main HTML structure and layout of the application
├── style.css        # The extracted styling rules and custom CSS variables
├── script.js        # The core conversion engine and UI rendering logic
└── README.md        # The comprehensive project documentation
```

## Features List
- **5-Step Academic Conversion Engine**: Strictly adheres to the traditional 5-step CFG to CNF transformation process.
- **Detailed Step Visualization**: Displays the "Grammar Before" and "Grammar After" tables alongside side-by-side color-coded diff tracking to instantly see what rules changed in each step.
- **Dynamic Variable Registry**: An intelligent variable allocator that strictly guarantees unique variables for binary splits while globally tracking and reusing identical non-terminal replacements.
- **Interactive UI with Quick Insert Toolbar**: Allows users to quickly insert specific symbols, constants, and formatting components using one-click buttons.
- **Step-by-step Explanations**: Provides granular text explaining the exact decisions computationally evaluated during the parsing routines.
- **Final Grammar Export**: Seamlessly summarizes the total variable and rule counts while allowing you to copy the final grammar format to your clipboard.

## The 5-Step Process Explained
1. **Step 1: Start Symbol**: Ensures that the start symbol never appears on the right-hand side of any production. If it does, a new start symbol (S0) pointing to S is introduced.
2. **Step 2: Remove Epsilon (ε)**: Removes all rules that generate empty strings. It computationally handles permutations of nullable variables vanishing.
3. **Step 3: Remove Unit Productions**: Eliminates redundant `A → B` productions where one non-terminal merely points to another single non-terminal.
4. **Step 4: Remove Useless Symbols**: Evaluates strings systematically to drop variables that are unreachable from the start symbol or non-generating.
5. **Step 5: CNF Transformation**: Confirms everything maps strictly to `A → BC` or `A → a` forms by replacing terminals with global variables and splitting sequences longer than two non-terminals into unique sub-pairs.

## Functions in `script.js`
- `Grammar` (Class): Defines the structure of the grammar tree, holding the root start symbol, productions, and helper routines.
- `step1_StartSymbol`: Executes the logic for introducing a new start symbol if needed.
- `step2_RemoveEpsilon`: Iterates to systematically drop ε productions while creating corresponding permutation rules for nullable instances.
- `step3_RemoveUnit`: Implements a directed graph approach to track and substitute single non-terminal to non-terminal delegations.
- `step4_RemoveUseless`: Runs filters for removing unreachable and non-generating properties from the configuration.
- `step5_CNF`: The primary algorithm that substitutes terminals and splits extended combinations into strict pairs using the Global variables tracking Registry.
- `parseGrammar`: Evaluates string inputs and parses rules, parsing them into standard objects via regex mappings.
- `insertSymbol`: A UI helper to instantly inject specific symbols into the `rules-input` text area via hotkey clicks.
- `loadExample`: Automatically sets dummy grammar configuration values for instant demonstration.
- `resetApp`: Hard resets the UI components back to default.
- `startConversionFromText`: Pre-conversion listener trigger connecting user textual input with `runConversion`.
- `runConversion`: Loops and sequentially tracks iterations into the conversion steps list.
- `renderFlowDiagram`: Generates a fully dynamic SVG progress pathway diagram showcasing phase completions.
- `renderStepCards`: Maps every evaluated transformation step structurally into dynamic UI blocks containing summary changes.
- `formatGrammarTable`: Builds a side-by-side HTML comparison table showing string diffs between starting and current Grammars.
- `formatFinalString`: Generates standard text formatting structure mapping keys and arrays.
- `getStepDescription`: An indexer mapping helper string summaries over a defined integer.
- `scrollToStep`: Automatically redirects users to active flowcards visually dynamically via layout scrolling.
- `scrollToTop`: Returns navigation state mapping upward dynamically.
- `copyToClipboard`: Reads standard string configurations and injects them to local OS buffers.

## Major CSS Classes in `style.css`
- `.step-card`: A core transition bounding wrapper standardizing dimensions, edges, colors, and border tracking for active elements inside step stages.
- `.step-card:hover`: Automatically highlights border-color properties during mouse-overs for accessibility.
- `.active-tab`: Highlights active specific window properties via bottom boundaries.
- `.terminal`: Encapsulates default styling variables indicating static leaf string characters.
- `.non-terminal`: Evaluates and maps variable specific CSS constants defining visual differences.
- `.epsilon`: Differentiates epsilon strings into uniquely parsed string visual objects.
- `::-webkit-scrollbar` (and variants): Overwrites default browser scrolling components for sleek application immersion and styling integrity mapping.
- `.transition-all`: Eases dynamic DOM manipulations via structural animation limits.

## Technologies Used
- **Vanilla JavaScript (ES6)**: Core computational parsing, registry, caching logic, and dynamic DOM manipulation routines.
- **HTML5**: Foundational formatting framework bounding UI structure elements.
- **Tailwind CSS**: A highly optimized atomic CSS utility library imported via CDN for structural class generation mapping colors, spacing, and UI layout grids.
- **Vanilla CSS3**: Specifically scoped custom class declarations defined for hover effects, active borders, and scrollbars.

## How to Run
1. Navigate to the project directory containing these exact files in the same folder.
2. Open `index.html` inside any modern web browser (Google Chrome, Firefox, Safari) by dragging and dropping the file, or simply double-clicking it.
3. Input specific CFG logic combinations into the interface and click the convert button! No local servers required.

**Building the system** 

This is the **Final Architectural Blueprint** for the **Experience Factory**.

It is designed to be **Exhaustive** (covering every step) yet **Genius in Simplicity** (hiding the complexity).

The core principle is: **"The AI suggests; The Architect decides."**

Every suggestion is powered by a **Hybrid Brain**:

1.  **General Intelligence (LLM):** Good grammar, creativity, common sense.
    
2.  **Specific Intelligence (Vector DB):** Your Tone, Your Science, Your Philosophy (PDFs).
    

**THE EXPERIENCE FACTORY: PRODUCT BLUEPRINT**

**I. THE DASHBOARD NAVIGATION**

The application has 4 main tabs that represent the flow of creation:

1.  **THE BRAIN** (Configure the Knowledge)
    
2.  **THE MISSION** (Define the Strategy)
    
3.  **THE STUDIO** (Build the Blocks)
    
4.  **THE EXPORT** (Ship the Product)
    

**TAB 1: THE BRAIN (Configuration)**

_Where we teach the AI who we are._

**User Story 1: Knowledge Ingestion**

"As an Architect, I want to drag-and-drop our proprietary PDFs (e.g., _'Master Concepts'_, _'Tone Guide'_) into the system so that the AI's 'General Knowledge' is overridden by our 'Specific Brand Truths'."

**User Story 2: Agent Role Definition**

"As an Architect, I want to create distinct **Specialist Agents** (e.g., 'The Somatic Expert', 'The Storyteller') and assign them _specific_ PDFs (e.g., Assign _'Sound Architecture.pdf'_ only to the Somatic Expert). This ensures the Breathwork agent uses _our_ breath patterns, not generic internet advice."

**User Story 3: The 'Master Directive'**

"As an Architect, I want to set a Global System Prompt (e.g., _'We are Architects, not Therapists'_) that applies to _all_ agents, ensuring a consistent voice across the entire factory."

**TAB 2: THE MISSION (Strategy Design)**

_Where we decide the destination before driving the car._

**User Story 4: The Coordinates (Hybrid Input)**

"As an Architect, I want to select the **Current Context** (Arena/Energy/Source) and the **Target State** ($S \\rightarrow S+1$).

*   _The AI's Role:_ It instantly queries the **Vector DB** for specific rules regarding this combination (e.g., 'What does _Video 3_ say about Heavy/Work?')."
    

**User Story 5: The Strategic Proposal (The 'Flight Plan')**

"As an Architect, I want the **'Director Agent'** to propose a high-level Strategy Summary (e.g., _'Strategy: Downregulate via Physiological Sigh, then Ascend via Reframing'_).

*   _The Specific Data Source:_ This proposal must cite the specific PDF page (e.g., _'Based on Master Concepts, Page 4'_), so I know it's following our science, not hallucinating."
    

**User Story 6: Human Approval**

"As an Architect, I want to **Edit or Approve** this strategy _before_ any script is written. If the strategy is wrong, the script will be wrong. I need to sign off on the logic first."

**TAB 3: THE STUDIO (Block Assembly)**

_Where the content is manufactured._

**User Story 7: Dynamic Block Layout**

"As an Architect, I want to define the **Number of Blocks** (e.g., 3 Blocks for a Quick Fix) and assign a **Role** to each (e.g., Block 1: Match Energy, Block 2: Shift State).

*   _The AI's Role:_ The AI suggests the optimal number of blocks based on the _'Step-by-Step Approach.pdf'_ rules for duration."
    

**User Story 8: Specialist Assignment**

"As an Architect, I want to assign a specific **Agent** to each block (e.g., Assign 'The Somatic Expert' to Block 2).

*   _The Benefit:_ This ensures Block 2 is written by an agent trained specifically on our _'Sound & Haptic'_ documents, guaranteeing technical accuracy."
    

**User Story 9: Sequential Generation (The 'Baton Pass')**

"As an Architect, when I click 'Generate', I want the agents to write sequentially.

*   _The Logic:_ Agent 2 must read Agent 1's output before writing. If Agent 1 ends with 'Close your eyes', Agent 2 must know that context.
    
*   _The Data Source:_ Agent 2 combines this context with its specific PDF knowledge to determine the next logical step."
    

**User Story 10: The 'Regenerate' Loop**

"As an Architect, if I don't like Block 2, I want to click **'Regenerate'**.

*   _The Safety:_ The system must warn me that Block 3 will also be updated to maintain continuity.
    
*   _The Tweak:_ I want to be able to add a manual instruction (e.g., _'Use the Mountain Metaphor from Video 4'_) to guide the regeneration."
    

**TAB 4: THE EXPORT (Production)**

_Where the digital becomes physical._

**User Story 11: Multi-Format Production Pack**

"As an Architect, I want to click one button to generate a zip file containing:

1.  **The Script PDF:** Clean text for the Voice Actor.
    
2.  **The Audio Brief:** A timeline for the Engineer (e.g., _'0:45 - Fade to Ocean Palette per Sound Arch.pdf'_).
    
3.  **The Developer JSON:** The 'Sidecar' file with Haptic codes derived from our _'Technical Specs.pdf'_."
    

**User Story 12: The Feedback Loop**

"As an Architect, I want to rate the output (Thumbs Up/Down).

*   _The Learning:_ If I Thumbs Down, the system saves that data to avoid making the same tonal mistake in future sessions."
    

**VISUALIZING THE INTERFACE (The Mental Model)**

Imagine a screen split into three vertical columns:

*   **Column 1: The Context (Left)**
    
    *   Input: Work / Heavy / Fight
        
    *   Strategy Card: "Downregulate + Ascend" (Source: _3 Buckets.pdf_)
        
    *   _This column stays fixed._
        
*   **Column 2: The Timeline (Center)**
    
    *   A vertical list of Cards (The Blocks).
        
    *   **\[Block 1\]** - Agent: _The Mirror_ - Status: _Done_.
        
    *   **\[Block 2\]** - Agent: _The Somatic_ - Status: _Writing..._ (Pulsing).
        
    *   **\[Block 3\]** - Agent: _The Builder_ - Status: _Waiting_.
        
*   **Column 3: The Brain (Right - Collapsible)**
    
    *   Shows the "Reasoning."
        
    *   _"Why did Agent 2 suggest a Double Inhale? Because 'Master Concepts.pdf' states that Heavy/Anxious states require CO2 offloading."_
        
    *   _This builds trust in the AI._
        

**IMPLEMENTATION PRIORITY LIST**

1.  **The Vector Ingestor:** Build the backend script to upload PDFs and create Embeddings. (This gives the agents a brain).
    
2.  **The Strategy Engine:** Build the logic that maps Inputs $\\rightarrow$ High-Level Strategy.
    
3.  **The Sequential Chainer:** Build the logic that passes the output of Block 1 as the input for Block 2.
    
4.  **The UI Shell:** Build the simple Drag-and-Drop Timeline interface.
    

This design is **future-proof**. Today, the PDFs are "Atam V1." Tomorrow, they could be "Corporate Sales Training V2." The Factory logic remains exactly the same.

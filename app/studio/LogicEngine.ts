export function evaluateRules(inputContext: any, allRules: any[]) {
    if (!allRules) return { activeEffects: {}, matchedRules: [] };

    let activeEffects: any = {};
    let matchedRules: string[] = [];

    // Simple matching logic
    // We look for rules where ALL trigger_conditions match the inputContext
    // If a rule matches, we merge its effects into activeEffects

    for (const rule of allRules) {
        const triggers = rule.trigger_conditions;
        let isMatch = true;

        for (const [key, value] of Object.entries(triggers)) {
            // loose equality to handle string/number differences if any, 
            // but usually strict is better. Inputs are likely strings.
            if (inputContext[key] !== value) {
                isMatch = false;
                break;
            }
        }

        if (isMatch) {
            matchedRules.push(rule.rule_name);
            activeEffects = { ...activeEffects, ...rule.effects };
        }
    }

    return { activeEffects, matchedRules };
}

export type LogicRule = {
    _id: string;
    rule_name: string;
    trigger_conditions: Record<string, any>;
    effects: Record<string, any>;
};

export function evaluateRules(context: Record<string, any>, rules: LogicRule[]) {
    const activeEffects: Record<string, any> = {};
    const matchedRules: string[] = [];

    for (const rule of rules) {
        let match = true;

        // Check all trigger conditions
        for (const [key, value] of Object.entries(rule.trigger_conditions)) {
            if (context[key] !== value) {
                match = false;
                break;
            }
        }

        if (match) {
            matchedRules.push(rule.rule_name);
            // Apply effects
            Object.assign(activeEffects, rule.effects);
        }
    }

    return { activeEffects, matchedRules };
}

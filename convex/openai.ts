"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import OpenAI from "openai";

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

export const generateScript = action({
    args: {
        context: v.any(), // The full context object
        template: v.string(), // The template string to guide the model
    },
    handler: async (ctx, args) => {
        if (!process.env.OPENAI_API_KEY) {
            throw new Error("Missing OPENAI_API_KEY in environment variables.");
        }

        const prompt = `
      You are an expert script writer using the Atam Method.
      
      CONTEXT:
      ${JSON.stringify(args.context, null, 2)}
      
      TEMPLATE/GUIDANCE:
      ${args.template}
      
      TASK:
      Write a script filling in the variables in the template based on the context. 
      Keep the tone consistent with the 'Identity' in the context.
      Use the 'Metaphor' vividly.
    `;

        const completion = await openai.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "gpt-4-turbo",
        });

        return completion.choices[0].message.content;
    },
});

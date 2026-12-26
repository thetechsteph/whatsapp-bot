import { pick } from '../../utils/format.js';
import type { Command } from '../types.js';

const FACTS = [
    'Octopuses have three hearts.',
    'Botanically, bananas are berries, but strawberries are not.',
    'A day on Venus is longer than its year.',
    'Honey is extremely resistant to spoiling thanks to its low moisture and acidity.',
    'Wombats produce cube-shaped droppings.',
    'Sharks are older than trees.',
    'The Eiffel Tower can grow up to about 15 cm taller in hot weather because metal expands.',
    'Scotland’s national animal is the unicorn.',
    'Lightning can be several times hotter than the surface of the Sun.',
];

export const factCommand: Command = {
    name: 'fact',
    description: 'Share a random fun fact.',
    category: 'fun',
    async run(ctx) {
        await ctx.reply(`🧠 Did you know? ${pick(FACTS)}`);
    },
};

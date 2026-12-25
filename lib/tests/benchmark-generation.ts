/** @fileoverview Стабильное измерение пропускной способности генераторов после прогрева шаблона. */

/**
 * Замеряет медианное время пяти полных серий, чтобы единичная пауза сборщика мусора
 * или планировщика при параллельном запуске не определяла результат проверки.
 * @param generate - Вызов проверяемого генератора.
 * @param iterations - Число вызовов в каждой серии.
 * @returns Медиана длительности серии в миллисекундах.
 */
export function measureGeneration(generate: () => string, iterations: number): number {
  generate();
  const durations: number[] = [];
  for (let sample = 0; sample < 5; sample++) {
    const start = performance.now();
    for (let i = 0; i < iterations; i++) generate();
    durations.push(performance.now() - start);
  }
  return durations.sort((a, b) => a - b)[2];
}

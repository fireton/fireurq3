import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Compiler } from "../src/compiler.js";
import { UrqlTextLoader } from "../src/io.js";
import { Parser } from "../src/parser.js";
import { vmStatus } from "../src/vm.js";
import {
  QuestScenarioHarness,
  resolveFromRepo,
  type QuestScenarioStep
} from "./scenario-harness.js";

const banana4Builds = [
  { path: "games/banana4/banana4.win.qst", encodingName: "cp1251" },
  { path: "games/banana4/banana4.dos.qst", encodingName: "cp866" }
] as const;

describe("Banana 4 scenarios", () => {
  it("parses both encoded builds without errors at the exact contest size limit", () => {
    for (const build of banana4Builds) {
      const bytes = readFileSync(resolveFromRepo(build.path));
      const load = UrqlTextLoader.decode(bytes, { encodingName: "auto" });
      const parse = Parser.parse(load.text);
      const ir = Compiler.compile(parse.program, parse.diagnostics);

      expect(bytes.byteLength).toBe(26 * 1024);
      expect(load.encodingName).toBe(build.encodingName);
      expect(parse.diagnostics.filter((item) => item.severity === "error")).toHaveLength(0);
      expect(ir.diagnostics.filter((item) => item.severity === "error")).toHaveLength(0);
    }
  });

  it("walks the winning, trap, and harmless-mistake scenarios without faults", () => {
    const scenarios = QuestScenarioHarness.loadScenariosFromJson(
      resolveFromRepo("tests/quests/banana4.walk.json")
    );

    expect(scenarios.length).toBeGreaterThanOrEqual(2);
    for (const build of banana4Builds) {
      for (const scenario of scenarios) {
        const result = QuestScenarioHarness.run({
          ...scenario,
          scriptPath: resolveFromRepo(build.path)
        });
        expect(result.detectedEncodingName).toBe(build.encodingName);
        expect(result.vm.status).not.toBe(vmStatus.faulted);
      }
    }
  });

  it("labels the mounted banana consistently in both encoded builds", () => {
    for (const build of banana4Builds) {
      const result = QuestScenarioHarness.run({
        scriptPath: resolveFromRepo(build.path),
        steps: [
          { pick: { caption: "Начать игру" } },
          { pick: { caption: "Попытаться открыть дверь" } },
          { pick: { caption: "Подойти к рабочему месту" } },
          { pick: { caption: "Осмотреть дозиметр" } },
          { pick: { caption: "Осмотреть калибровочное место" } },
          { pick: { caption: "Установить ноль в освинцованной камере" } },
          { pick: { caption: "Осмотреть банан" } },
          { pick: { caption: "Применить банан здесь" } },
          { pick: { caption: "Закрепить банан в держателе" } }
        ]
      });

      expect(result.vm.buttons.map((button) => button.caption)).toContain(
        "Осмотреть банан в держателе"
      );
      expect(result.vm.buttons.map((button) => button.caption)).not.toContain("Осмотреть банан");
    }
  });

  it("shows all levers but harmlessly rejects an unmeasured one", () => {
    for (const build of banana4Builds) {
      const result = QuestScenarioHarness.run({
        scriptPath: resolveFromRepo(build.path),
        steps: [
          { pick: { caption: "Начать игру" } },
          { pick: { caption: "Попытаться открыть дверь" } },
          { pick: { caption: "Подойти к рабочему месту" } },
          { pick: { caption: "Осмотреть дозиметр" } },
          { pick: { caption: "Осмотреть калибровочное место" } },
          { pick: { caption: "Установить ноль в освинцованной камере" } },
          { pick: { caption: "Осмотреть банан" } },
          { pick: { caption: "Применить банан здесь" } },
          { pick: { caption: "Закрепить банан в держателе" } },
          { pick: { caption: "Отойти от рабочего места" } },
          { pick: { caption: "Посмотреть на реактор" } },
          { pick: { caption: "Начать измерение контуров" } },
          { pick: { caption: "Измерить левый контур" } },
          { pick: { caption: "Осмотреть банан в держателе" } },
          { pick: { caption: "Съесть банан" } },
          { pick: { caption: "Перейти к рычагам остановки" } },
          { pick: { caption: "Дёрнуть центральный рычаг" } }
        ]
      });

      expect(result.vm.context.variables.tryGet("safe")?.numberValue).toBe(0);
      expect(result.vm.context.variables.tryGet("cal_state")?.numberValue).toBe(0);
      expect(result.vm.context.variables.tryGet("deaths")?.numberValue).toBe(0);
      expect(result.vm.outputText).toContain("Этот контур не измерен");
      expect(result.vm.buttons.map((button) => button.caption)).toEqual([
        "Дёрнуть левый рычаг",
        "Дёрнуть центральный рычаг",
        "Дёрнуть правый рычаг"
      ]);
    }
  });

  it("keeps all lever choices visible after the central result was saved", () => {
    for (const build of banana4Builds) {
      const result = QuestScenarioHarness.run({
        scriptPath: resolveFromRepo(build.path),
        steps: [
          { pick: { caption: "Начать игру" } },
          { pick: { caption: "Попытаться открыть дверь" } },
          { pick: { caption: "Подойти к рабочему месту" } },
          { pick: { caption: "Осмотреть дозиметр" } },
          { pick: { caption: "Осмотреть калибровочное место" } },
          { pick: { caption: "Установить ноль в освинцованной камере" } },
          { pick: { caption: "Осмотреть банан" } },
          { pick: { caption: "Применить банан здесь" } },
          { pick: { caption: "Закрепить банан в держателе" } },
          { pick: { caption: "Отойти от рабочего места" } },
          { pick: { caption: "Посмотреть на реактор" } },
          { pick: { caption: "Начать измерение контуров" } },
          { pick: { caption: "Измерить центральный контур" } },
          { pick: { caption: "Осмотреть банан в держателе" } },
          { pick: { caption: "Съесть банан" } },
          { pick: { caption: "Перейти к рычагам остановки" } }
        ]
      });

      expect(result.vm.context.variables.tryGet("safe")?.numberValue).toBe(1);
      expect(result.vm.context.variables.tryGet("cal_state")?.numberValue).toBe(0);
      expect(result.vm.buttons.map((button) => button.caption)).toEqual([
        "Дёрнуть левый рычаг",
        "Дёрнуть центральный рычаг",
        "Дёрнуть правый рычаг"
      ]);
    }
  });

  it("explodes after enough deliberate delay", () => {
    const delaySteps: QuestScenarioStep[] = [];
    for (let index = 0; index < 25; index += 1) {
      delaySteps.push(
        { pick: { caption: "Подойти к рабочему месту" } },
        { pick: { caption: "Отойти от рабочего места" } }
      );
    }

    for (const build of banana4Builds) {
      const result = QuestScenarioHarness.run({
        scriptPath: resolveFromRepo(build.path),
        steps: [
          { pick: { caption: "Начать игру" } },
          { pick: { caption: "Попытаться открыть дверь" } },
          ...delaySteps,
          { pick: { caption: "Подойти к рабочему месту" } }
        ],
        finalCheckpoint: {
          status: vmStatus.waitingForChoice,
          numberVariables: { deaths: 1 },
          outputContains: ["Мощность реактора достигает 100%"]
        }
      });

      expect(result.detectedEncodingName).toBe(build.encodingName);
      expect(result.vm.buttons.map((button) => button.caption)).toContain("Попробовать снова");
    }
  });
});

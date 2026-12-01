import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Compiler } from "../src/compiler.js";
import { UrqlTextLoader } from "../src/io.js";
import type { IrProgram } from "../src/ir.js";
import { Parser } from "../src/parser.js";
import { EvalContext } from "../src/runtime.js";
import { VirtualMachine, vmStatus } from "../src/vm.js";
import {
  QuestScenarioHarness,
  resolveFromRepo,
  type QuestCheckpoint,
  type QuestScenarioStep
} from "./scenario-harness.js";

const builds = [
  { name: "Windows-1251", path: "games/banana4/banana4.win.qst", encoding: "cp1251" },
  { name: "DOS CP866", path: "games/banana4/banana4.dos.qst", encoding: "cp866" }
] as const;

const step = (caption: string): QuestScenarioStep => ({ pick: { caption } });
const steps = (...captions: string[]): QuestScenarioStep[] => captions.map(step);

const correctCalibration = steps(
  "Начать игру",
  "Подойти к рабочему месту",
  "Осмотреть дозиметр",
  "Осмотреть калибровочное место",
  "Установить ноль в освинцованной камере",
  "Осмотреть банан",
  "Применить банан здесь",
  "Закрепить банан в держателе"
);

const correctReactor = [
  ...correctCalibration,
  ...steps("Заняться калибровкой", "Проверить реактор дозиметром")
];

interface PathCase {
  name: string;
  steps: QuestScenarioStep[];
  checkpoint: QuestCheckpoint;
}

const winningCases: PathCase[] = [
  {
    name: "wins with the intact reference after only the central measurement",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг",
        "Выйти из лаборатории"
      )
    ],
    checkpoint: {
      status: vmStatus.halted,
      numberVariables: { safe: 1, reactor_stopped: 1, deaths: 0 },
      outputContains: ["БЕЗОПАСНЫЙ КОНТУР ПОДТВЕРЖДЁН", "ХОРОШИЙ КОНЕЦ"]
    }
  },
  {
    name: "wins after eating the reference once the central result is saved",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Осмотреть банан в держателе",
        "Съесть банан",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг",
        "Выйти из лаборатории"
      )
    ],
    checkpoint: {
      status: vmStatus.halted,
      numberVariables: {
        safe: 1,
        banana_state: 2,
        banana_mounted: 0,
        cal_state: 0,
        reactor_stopped: 1,
        deaths: 0
      },
      outputContains: ["РЕЗУЛЬТАТ СОХРАНЁН", "ХОРОШИЙ КОНЕЦ"]
    }
  },
  {
    name: "wins after peeling the reference once the central result is saved",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Осмотреть банан в держателе",
        "Очистить банан",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг",
        "Выйти из лаборатории"
      )
    ],
    checkpoint: {
      status: vmStatus.halted,
      numberVariables: {
        safe: 1,
        banana_state: 1,
        banana_mounted: 0,
        cal_state: 0,
        reactor_stopped: 1,
        deaths: 0
      },
      outputContains: ["БЕЗОПАСНЫЙ КОНТУР ПОДТВЕРЖДЁН", "ХОРОШИЙ КОНЕЦ"]
    }
  },
  {
    name: "may eat the intact banana after stopping the reactor and then leave",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг",
        "Осмотреть банан в держателе",
        "Применить банан здесь",
        "Выйти из лаборатории"
      )
    ],
    checkpoint: {
      status: vmStatus.halted,
      numberVariables: { banana_state: 2, reactor_stopped: 1, deaths: 0 },
      outputContains: ["частное мнение", "ХОРОШИЙ КОНЕЦ"]
    }
  }
];

const deathCases: PathCase[] = [
  {
    name: "dies after pulling the manual stop before identifying a contour",
    steps: steps(
      "Начать игру",
      "Подойти к аварийному терминалу",
      "Попытаться остановить реактор штатно",
      "Дёрнуть рычаг ручной остановки"
    ),
    checkpoint: { outputContains: ["открывает слив охлаждения"] }
  },
  {
    name: "dies after pressing every terminal button",
    steps: steps(
      "Начать игру",
      "Подойти к аварийному терминалу",
      "Изучить состояние реактора",
      "Нажать все кнопки одновременно"
    ),
    checkpoint: { outputContains: ["отключает ограничения"] }
  },
  {
    name: "dies after starting the purge from inside the laboratory",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Съесть банан",
      "Подойти к аварийному терминалу",
      "Изучить состояние реактора",
      "Включить аварийную продувку"
    ),
    checkpoint: { outputContains: ["пригодным для дыхания"] }
  },
  {
    name: "dies in the radioactive-waste cabinet press",
    steps: steps(
      "Начать игру",
      "Подойти к рабочему месту",
      "Прочитать плакат на стене",
      "Заглянуть в шкаф для отходов"
    ),
    checkpoint: { outputContains: ["Автоматический пресс"] }
  },
  {
    name: "dies after using themself as the calibration source",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Съесть банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Использовать себя как источник"
    ),
    checkpoint: { outputContains: ["признаёт вас радиоактивным отходом"] }
  },
  {
    name: "dies after opening the reactor shielding",
    steps: steps(
      "Начать игру",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Открыть защитный экран"
    ),
    checkpoint: { outputContains: ["смертельной дозе"] }
  },
  {
    name: "dies after measuring and pulling the left contour",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить левый контур",
        "Перейти к рычагам остановки",
        "Дёрнуть левый рычаг"
      )
    ],
    checkpoint: { outputContains: ["останавливает вентиляцию"] }
  },
  {
    name: "dies after measuring and pulling the right contour",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить правый контур",
        "Перейти к рычагам остановки",
        "Дёрнуть правый рычаг"
      )
    ],
    checkpoint: { outputContains: ["выводит управляющие стержни"] }
  },
  {
    name: "dies because zero was set on the open table",
    steps: [
      ...steps(
        "Начать игру",
        "Подойти к рабочему месту",
        "Осмотреть дозиметр",
        "Осмотреть калибровочное место",
        "Установить ноль прямо на столе",
        "Осмотреть банан",
        "Применить банан здесь",
        "Закрепить банан в держателе",
        "Заняться калибровкой",
        "Проверить реактор дозиметром",
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг"
      )
    ],
    checkpoint: { outputContains: ["Ноль, установленный на открытом столе"] }
  },
  {
    name: "dies because the dosimeter was calibrated by eye",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Съесть банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Откалибровать дозиметр на глаз",
      "Отойти от рабочего места",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Начать измерение контуров",
      "Измерить центральный контур",
      "Перейти к рычагам остановки",
      "Дёрнуть центральный рычаг"
    ),
    checkpoint: { outputContains: ["Калибровка на глаз"] }
  },
  {
    name: "dies because a peeled banana was reassembled",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть калибровочное место",
      "Установить ноль в освинцованной камере",
      "Осмотреть банан",
      "Применить кожуру здесь",
      "Завернуть банан обратно",
      "Осмотреть банан",
      "Применить кожуру здесь",
      "Закрепить собранный банан",
      "Заняться калибровкой",
      "Проверить реактор дозиметром",
      "Начать измерение контуров",
      "Измерить центральный контур",
      "Перейти к рычагам остановки",
      "Дёрнуть центральный рычаг"
    ),
    checkpoint: { outputContains: ["сохранил форму лишь в юридическом смысле"] }
  },
  {
    name: "dies after calibrating on banana mash made by impact repair",
    steps: steps(
      "Начать игру",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть банан",
      "Применить банан здесь",
      "Починить дозиметр бананом",
      "Откалибровать дозиметр по пюре",
      "Отойти от рабочего места",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Начать измерение контуров",
      "Измерить центральный контур",
      "Перейти к рычагам остановки",
      "Дёрнуть центральный рычаг"
    ),
    checkpoint: { outputContains: ["Толщина слоя пюре"] }
  },
  {
    name: "dies after calibrating on banana mash made in the socket",
    steps: steps(
      "Начать игру",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть банан",
      "Применить банан здесь",
      "Засунуть банан в гнездо",
      "Откалибровать дозиметр по пюре",
      "Отойти от рабочего места",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Начать измерение контуров",
      "Измерить центральный контур",
      "Перейти к рычагам остановки",
      "Дёрнуть центральный рычаг"
    ),
    checkpoint: { outputContains: ["Толщина слоя пюре"] }
  },
  {
    name: "dies after throwing the banana into the reactor",
    steps: steps(
      "Начать игру",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Осмотреть банан",
      "Применить банан здесь",
      "Бросить банан в реактор"
    ),
    checkpoint: { outputContains: ["заполняет лабораторию азотом"] }
  },
  {
    name: "dies after wrapping a measured lever in banana peel",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Перейти к рычагам остановки",
        "Осмотреть банан в держателе",
        "Очистить банан",
        "Осмотреть банан",
        "Применить кожуру здесь"
      )
    ],
    checkpoint: { outputContains: ["отключает охлаждающий контур"] }
  },
  {
    name: "dies after giving up in the peeled-banana trap",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть калибровочное место",
      "Установить ноль в освинцованной камере",
      "Осмотреть банан",
      "Применить кожуру здесь",
      "Положить мякоть в держатель",
      "Осмотреть банан",
      "Применить кожуру здесь",
      "Завернуть банан обратно",
      "Отойти от прибора",
      "Отойти от рабочего места",
      "Пасть духом"
    ),
    checkpoint: { outputContains: ["прекращаете попытки"] }
  },
  {
    name: "dies after waiting in the eaten-banana trap",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Съесть банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Откалибровать дозиметр на глаз",
      "Прочитать плакат на стене",
      "Поискать другой источник",
      "Поискать другой источник",
      "Поискать другой источник",
      "Отойти от рабочего места",
      "Ждать конца"
    ),
    checkpoint: { outputContains: ["Ожидание проходит спокойно"] }
  }
];

for (const deathCase of deathCases) {
  deathCase.checkpoint = {
    status: vmStatus.waitingForChoice,
    numberVariables: { deaths: 1 },
    ...deathCase.checkpoint
  };
}

const harmlessCases: PathCase[] = [
  {
    name: "treats a banana phone call as harmless",
    steps: steps("Начать игру", "Осмотреть банан", "Применить банан здесь"),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["Связь отсутствует полностью"] }
  },
  {
    name: "treats a broken-dosimeter measurement as harmless",
    steps: steps(
      "Начать игру",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Измерить реактор неисправным дозиметром"
    ),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["неопределившимися единицами"] }
  },
  {
    name: "treats shielding with a whole banana as harmless",
    steps: steps(
      "Начать игру",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Осмотреть банан",
      "Применить банан здесь",
      "Заслониться бананом"
    ),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["недостаточную атомную массу"] }
  },
  {
    name: "treats shielding with banana peel as harmless",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Осмотреть банан",
      "Применить кожуру здесь"
    ),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["ровно ноль процентов"] }
  },
  {
    name: "treats covering the terminal lamp with peel as harmless",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Подойти к аварийному терминалу",
      "Осмотреть банан",
      "Применить кожуру здесь"
    ),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["авария сохраняет независимость"] }
  },
  {
    name: "treats polishing reactor glass with peel as harmless",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Попытаться открыть дверь",
      "Посмотреть на реактор",
      "Осмотреть банан",
      "Применить кожуру здесь"
    ),
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["сохраняете вертикальное положение"] }
  },
  {
    name: "treats using a banana in place of a lever as harmless",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить центральный контур",
        "Перейти к рычагам остановки",
        "Осмотреть банан в держателе",
        "Применить банан здесь"
      )
    ],
    checkpoint: { numberVariables: { deaths: 0 }, outputContains: ["инженерный изгиб"] }
  },
  {
    name: "turns a banana inserted into the socket into mash without immediate death",
    steps: steps(
      "Начать игру",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть банан",
      "Применить банан здесь",
      "Засунуть банан в гнездо"
    ),
    checkpoint: {
      numberVariables: { deaths: 0, banana_state: 3, cal_state: 0 },
      outputContains: ["оператор сохраняет прежнюю"]
    }
  },
  {
    name: "allows inspecting banana mash without immediate death",
    steps: steps(
      "Начать игру",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть банан",
      "Применить банан здесь",
      "Починить дозиметр бананом",
      "Осмотреть банановое пюре"
    ),
    checkpoint: {
      numberVariables: { deaths: 0, banana_state: 3, mash_seen: 1 },
      outputContains: ["между кнопками дозиметра"]
    }
  },
  {
    name: "rejects peeled banana pulp as a calibration shape without death",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Подойти к рабочему месту",
      "Осмотреть дозиметр",
      "Осмотреть калибровочное место",
      "Установить ноль в освинцованной камере",
      "Осмотреть банан",
      "Применить кожуру здесь",
      "Положить мякоть в держатель"
    ),
    checkpoint: {
      numberVariables: { deaths: 0, pulp_test: 1 },
      outputContains: ["отклоняет геометрию"]
    }
  },
  {
    name: "allows eating peeled pulp without immediate death",
    steps: steps(
      "Начать игру",
      "Осмотреть банан",
      "Очистить банан",
      "Осмотреть банан",
      "Съесть мякоть"
    ),
    checkpoint: {
      numberVariables: { deaths: 0, banana_state: 2, cal_state: 0 },
      outputContains: ["Кожура остаётся"]
    }
  },
  {
    name: "rejects an unmeasured lever without death",
    steps: [
      ...correctReactor,
      ...steps(
        "Начать измерение контуров",
        "Измерить левый контур",
        "Перейти к рычагам остановки",
        "Дёрнуть центральный рычаг"
      )
    ],
    checkpoint: { numberVariables: { deaths: 0, safe: 0 }, outputContains: ["Этот контур не измерен"] }
  }
];

describe.each(builds)("Banana 4 comprehensive scenarios: $name", (build) => {
  const scriptPath = resolveFromRepo(build.path);

  it.each(winningCases)("$name", (testCase) => {
    const result = QuestScenarioHarness.run({
      scriptPath,
      steps: testCase.steps,
      finalCheckpoint: { hasErrorDiagnostics: false, ...testCase.checkpoint }
    });
    expect(result.detectedEncodingName).toBe(build.encoding);
  });

  it.each(deathCases)("$name", (testCase) => {
    const result = QuestScenarioHarness.run({
      scriptPath,
      steps: testCase.steps,
      finalCheckpoint: { hasErrorDiagnostics: false, ...testCase.checkpoint }
    });
    expect(result.vm.buttons.map((button) => button.caption)).toEqual(["Попробовать снова"]);
  });

  it.each(harmlessCases)("$name", (testCase) => {
    const result = QuestScenarioHarness.run({
      scriptPath,
      steps: testCase.steps,
      finalCheckpoint: {
        status: vmStatus.waitingForChoice,
        hasErrorDiagnostics: false,
        ...testCase.checkpoint
      }
    });
    expect(result.vm.buttons.length).toBeGreaterThan(0);
  });

  it("does not advance power merely by opening and closing banana inspection", () => {
    QuestScenarioHarness.run({
      scriptPath,
      steps: [
        step("Начать игру"),
        { pick: { caption: "Осмотреть банан" }, checkpoint: { numberVariables: { power: 20 } } },
        { pick: { caption: "Убрать банан" }, checkpoint: { numberVariables: { power: 20 } } },
        { pick: { caption: "Осмотреть банан" }, checkpoint: { numberVariables: { power: 20 } } },
        { pick: { caption: "Применить банан здесь" }, checkpoint: { numberVariables: { power: 23 } } }
      ]
    });
  });

  it("explodes on the first action past 98 percent and resets state on restart", () => {
    const delay: QuestScenarioStep[] = [];
    for (let index = 0; index < 25; index += 1) {
      delay.push(step("Подойти к рабочему месту"), step("Отойти от рабочего места"));
    }

    QuestScenarioHarness.run({
      scriptPath,
      steps: [
        step("Начать игру"),
        step("Попытаться открыть дверь"),
        ...delay,
        {
          pick: { caption: "Подойти к рабочему месту" },
          checkpoint: {
            numberVariables: { power: 101, deaths: 1 },
            outputContains: [
              "Сирена переходит на более убедительный тон",
              "За стеклом становится светлее",
              "Пол начинает дрожать",
              "Мощность реактора достигает 100%"
            ]
          }
        },
        {
          pick: { caption: "Попробовать снова" },
          checkpoint: {
            numberVariables: {
              power: 20,
              deaths: 1,
              door_seen: 0,
              banana_state: 0,
              safe: 0,
              scans: 0,
              reactor_stopped: 0
            },
            inventory: { "Банан": 1 }
          }
        }
      ]
    });
  });

  it("increments the run-local death counter across separate attempts", () => {
    QuestScenarioHarness.run({
      scriptPath,
      steps: steps(
        "Начать игру",
        "Подойти к аварийному терминалу",
        "Изучить состояние реактора",
        "Нажать все кнопки одновременно",
        "Попробовать снова",
        "Подойти к аварийному терминалу",
        "Изучить состояние реактора",
        "Нажать все кнопки одновременно"
      ),
      finalCheckpoint: {
        status: vmStatus.waitingForChoice,
        numberVariables: { deaths: 2 },
        outputContains: ["В этой игре вы погибли 2 раз"]
      }
    });
  });
});

interface CompiledQuest {
  program: IrProgram;
  encoding: string;
}

function compileQuest(path: string): CompiledQuest {
  const load = UrqlTextLoader.decode(readFileSync(path), { encodingName: "auto" });
  const parse = Parser.parse(load.text);
  const program = Compiler.compile(parse.program, parse.diagnostics);
  expect(program.diagnostics.filter((item) => item.severity === "error")).toHaveLength(0);
  return { program, encoding: load.encodingName };
}

function replay(compiled: CompiledQuest, targets: readonly string[]): VirtualMachine {
  const context = new EvalContext();
  context.charCodeEncodingName = compiled.encoding;
  const vm = new VirtualMachine(compiled.program, context);
  vm.runUntilWaitOrHalt(10_000);

  for (const target of targets) {
    expect(vm.status, `Cannot select '${target}' after ${targets.join(" -> ")}`).toBe(
      vmStatus.waitingForChoice
    );
    const button = vm.buttons.find((item) => item.target === target);
    expect(
      button,
      `Target '${target}' is unavailable. Buttons: ${vm.buttons
        .map((item) => `${item.caption} -> ${item.target}`)
        .join(", ")}`
    ).toBeDefined();
    vm.chooseButton(button!.id);
    vm.runUntilWaitOrHalt(10_000);
  }

  return vm;
}

function fingerprint(vm: VirtualMachine): string {
  const targets = new Set(vm.buttons.map((button) => button.target));
  const bananaFlow = [...targets].some(
    (target) =>
      target.startsWith("banana_") ||
      [
        "banana_return",
        "act_phone",
        "act_banana_hit",
        "act_banana_socket",
        "act_banana_mark",
        "act_pulp_mark",
        "act_rewrapped_mark",
        "act_banana_shield",
        "act_banana_lever",
        "act_final_eat"
      ].includes(target)
  );
  const calibrationFlow = bananaFlow || targets.has("calibration") || targets.has("act_go_reactor");
  const reactorFlow =
    targets.has("scan_menu") ||
    targets.has("levers") ||
    targets.has("act_scan_left") ||
    targets.has("act_scan_center") ||
    targets.has("act_scan_right") ||
    targets.has("act_lever_left") ||
    targets.has("act_lever_center") ||
    targets.has("act_lever_right");
  const relevantVariables = [
    ...(bananaFlow ? ["banana_context", "pulp_test", "rewrapped"] : []),
    ...(calibrationFlow ? ["zero_state", "cal_state"] : []),
    ...(reactorFlow ? ["cal_state", "scan_left", "scan_center", "scan_right", "safe"] : [])
  ];
  const outcomeState = [...new Set(relevantVariables)]
    .map((name) => `${name}=${vm.context.variables.tryGet(name)?.numberValue ?? "missing"}`)
    .join(";");
  const buttons = vm.buttons.map((button) => `${button.target}:${button.caption}`).join("|");
  return `${vm.status};${outcomeState};buttons=${buttons}`;
}

describe.each(builds)("Banana 4 reachable UI states: $name", (build) => {
  it("has one to four actions in every distinct reachable button layout and no accidental dead end", () => {
    const compiled = compileQuest(resolveFromRepo(build.path));
    const queue: string[][] = [[]];
    const seen = new Set<string>();
    const reachedTargets = new Set<string>();
    let haltedWins = 0;

    while (queue.length > 0) {
      const path = queue.shift()!;
      const vm = replay(compiled, path);
      const state = fingerprint(vm);
      if (seen.has(state)) {
        continue;
      }
      seen.add(state);

      expect(vm.status).not.toBe(vmStatus.faulted);
      if (vm.status === vmStatus.halted) {
        expect(vm.outputText).toContain("ХОРОШИЙ КОНЕЦ");
        haltedWins += 1;
        continue;
      }

      expect(vm.status).toBe(vmStatus.waitingForChoice);
      expect(vm.buttons.length, `No action after ${path.join(" -> ")}`).toBeGreaterThan(0);
      expect(
        vm.buttons.length,
        `Too many actions after ${path.join(" -> ")}: ${vm.buttons
          .map((button) => button.caption)
          .join(", ")}`
      ).toBeLessThanOrEqual(4);

      for (const button of vm.buttons) {
        reachedTargets.add(button.target);
        const isDeathRestart =
          button.target === "start" && vm.context.variables.tryGet("power") !== null;
        if (!isDeathRestart) {
          queue.push([...path, button.target]);
        }
      }

      expect(seen.size, "Reachable-state search exceeded its safety bound").toBeLessThan(5_000);
    }

    expect(haltedWins).toBeGreaterThan(0);
    expect(seen.size).toBeGreaterThan(100);
    const interactiveLabels = [...compiled.program.labelMap.keys()].filter(
      (label) => label.startsWith("act_") || label === "finish"
    );
    for (const target of interactiveLabels) {
      expect(reachedTargets, `Reachable-state search never exposed '${target}'`).toContain(target);
    }
  }, 30_000);
});

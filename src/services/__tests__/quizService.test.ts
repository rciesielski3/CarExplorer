import axios from "axios";

import { fetchQuizQuestions } from "../quizService";
import { translateQuestions } from "../translateService";

jest.mock("axios");
jest.mock("../translateService", () => ({
  translateQuestions: jest.fn(async (q) => q),
}));

const apiResponse = {
  data: {
    results: [
      {
        question:
          "Which brand made the &quot;Beetle&quot; &amp; the Ford&#039;s rival?",
        correct_answer: "Citro&euml;n &amp; Co",
        incorrect_answers: ["Ford&#039;s", "&#x41;udi", "Plain"],
      },
    ],
  },
};

describe("fetchQuizQuestions entity decoding", () => {
  beforeEach(() => {
    (axios.get as jest.Mock).mockResolvedValue(apiResponse);
    (translateQuestions as jest.Mock).mockClear();
  });

  it("decodes question, answer and options", async () => {
    const [q] = await fetchQuizQuestions("en");

    expect(q.question).toBe(
      'Which brand made the "Beetle" & the Ford\'s rival?',
    );
    expect(q.answer).toBe("Citroën & Co");
    expect([...q.options].sort()).toEqual(
      ["Audi", "Citroën & Co", "Ford's", "Plain"].sort(),
    );
    expect(q.options).toContain(q.answer);
  });

  it("decodes before translating", async () => {
    await fetchQuizQuestions("pl");

    const sent = (translateQuestions as jest.Mock).mock.calls[0][0];
    expect(sent[0].question).not.toMatch(/&\w+;|&#/);
    expect(sent[0].answer).toBe("Citroën & Co");
    expect(sent[0].options).toContain(sent[0].answer);
  });
});

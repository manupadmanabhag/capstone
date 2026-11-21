"""Two one-task crews. The Flow orders them. Neither crew has a manager."""

from crewai import Agent, Crew, Process, Task
from crewai.project import CrewBase, agent, task

from mea_prep.tools.web_search import get_web_search_tool


def _task_config(raw: dict) -> dict:
    cfg = dict(raw)
    cfg.pop("agent", None)
    return cfg


@CrewBase
class MeaPrep:
    """Prep slice: PublicResearcher then BriefComposer. Delegation stays off."""

    agents_config = "config/agents.yaml"
    tasks_config = "config/tasks.yaml"

    @agent
    def public_researcher(self) -> Agent:
        return Agent(
            config=self.agents_config["public_researcher"],
            tools=[get_web_search_tool()],
            allow_delegation=False,
            max_iter=8,
            max_retry_limit=2,
            cache=False,
        )

    @agent
    def brief_composer(self) -> Agent:
        return Agent(
            config=self.agents_config["brief_composer"],
            tools=[],
            allow_delegation=False,
            max_iter=4,
            max_retry_limit=2,
        )

    @task
    def research(self) -> Task:
        researcher = self.public_researcher()
        return Task(
            config=_task_config(self.tasks_config["research"]),
            agent=researcher,
        )

    @task
    def compose_brief(self) -> Task:
        composer = self.brief_composer()
        return Task(
            config=_task_config(self.tasks_config["compose_brief"]),
            agent=composer,
        )

    def research_crew(self) -> Crew:
        task = self.research()
        return Crew(
            agents=[task.agent],
            tasks=[task],
            process=Process.sequential,
            verbose=True,
            memory=False,
        )

    def brief_crew(self) -> Crew:
        task = self.compose_brief()
        return Crew(
            agents=[task.agent],
            tasks=[task],
            process=Process.sequential,
            verbose=True,
            memory=False,
        )

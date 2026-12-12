"""Typed records for every source file. Pydantic does field-level validation;
cross-record rules live in validate.py."""
from __future__ import annotations

from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator
import unicodedata


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s.strip())


class Category(str, Enum):
    brahman = "brahman"
    grantha = "grantha"
    deva = "deva"
    devi = "devi"
    avatara = "avatara"
    asura = "asura"
    rishi = "rishi"
    acharya = "acharya"
    raja = "raja"
    divya = "divya"


class Figure(BaseModel):
    id: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    name: str
    devanagari: str
    category: Category
    epithet: str
    description: str

    @field_validator("name", "devanagari", "epithet", "description", mode="before")
    @classmethod
    def _nfc(cls, v: str) -> str:
        return nfc(v or "")


class Relation(BaseModel):
    source: str
    target: str
    relation: str
    citation: str
    basis: Literal["text", "tradition"] | str  # checked by the gate, so bad rows are reported, not crashed on

    @field_validator("relation", "citation", mode="before")
    @classmethod
    def _nfc(cls, v: str) -> str:
        return nfc(v or "")


class JourneyStep(BaseModel):
    figure: str
    narration: str


class QuizItem(BaseModel):
    q: str
    options: list[str]
    answer: int


class Journey(BaseModel):
    id: str
    title: str
    subtitle: str
    source: str
    steps: list[JourneyStep]
    quiz: list[QuizItem]


class Verse(BaseModel):
    figure: str
    devanagari: str
    iast: str
    translation: str
    ref: str


class Realm(BaseModel):
    id: str
    house: int = Field(ge=0, le=12)
    name: str
    devanagari: str
    categories: list[str] = []
    members: list[str] = []


class Sources(BaseModel):
    figures: list[Figure]
    relations: list[Relation]
    journeys: list[Journey]
    verses: list[Verse]
    realms: list[Realm]
    aura_defaults: dict[str, str]
    auras: dict[str, list[str]]

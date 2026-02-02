-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

--------------------------------------------------
-- USER
--------------------------------------------------
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL
);

--------------------------------------------------
-- PROJECT
--------------------------------------------------
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    title TEXT NOT NULL,
    style_preset_id TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

--------------------------------------------------
-- SCRIPT
--------------------------------------------------
CREATE TABLE scripts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL,
    file_type TEXT,
    raw_text TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

--------------------------------------------------
-- EXPORT
--------------------------------------------------
CREATE TABLE exports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL,
    export_type TEXT,
    file_path TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

--------------------------------------------------
-- SCENE
--------------------------------------------------
CREATE TABLE scenes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL,
    scene_index INT NOT NULL,
    location TEXT,
    mood TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

--------------------------------------------------
-- SHOT
--------------------------------------------------
CREATE TABLE shots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scene_id UUID NOT NULL,
    shot_index INT NOT NULL,
    shot_type TEXT,
    FOREIGN KEY (scene_id) REFERENCES scenes(id) ON DELETE CASCADE
);

--------------------------------------------------
-- CHARACTER
--------------------------------------------------
CREATE TABLE characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL,
    name TEXT NOT NULL,
    visual_traits TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

--------------------------------------------------
-- CHARACTER MEMORY
--------------------------------------------------
CREATE TABLE character_memory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    character_id UUID NOT NULL,
    face_seed INT,
    clothing TEXT,
    color_palette JSON,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
);

--------------------------------------------------
-- COMIC PAGE
--------------------------------------------------
CREATE TABLE comic_pages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL,
    page_number INT NOT NULL,
    layout_type TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

--------------------------------------------------
-- PANEL
--------------------------------------------------
CREATE TABLE panels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shot_id UUID NOT NULL,
    panel_index INT NOT NULL,
    emotion TEXT,
    seed INT,
    FOREIGN KEY (shot_id) REFERENCES shots(id) ON DELETE CASCADE
);

--------------------------------------------------
-- PANEL PLACEMENT
--------------------------------------------------
CREATE TABLE panel_placements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    panel_id UUID NOT NULL,
    page_id UUID NOT NULL,
    x INT,
    y INT,
    width INT,
    height INT,
    FOREIGN KEY (panel_id) REFERENCES panels(id) ON DELETE CASCADE,
    FOREIGN KEY (page_id) REFERENCES comic_pages(id) ON DELETE CASCADE
);

--------------------------------------------------
-- DIALOGUE
--------------------------------------------------
CREATE TABLE dialogues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    panel_id UUID NOT NULL,
    text TEXT,
    bubble_type TEXT,
    FOREIGN KEY (panel_id) REFERENCES panels(id) ON DELETE CASCADE
);

--------------------------------------------------
-- IMAGE
--------------------------------------------------
CREATE TABLE images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    panel_id UUID NOT NULL,
    model_name TEXT,
    image_path TEXT,
    FOREIGN KEY (panel_id) REFERENCES panels(id) ON DELETE CASCADE
);

--------------------------------------------------
-- CHARACTER ↔ PANEL (appears_in)
--------------------------------------------------
CREATE TABLE character_panels (
    character_id UUID NOT NULL,
    panel_id UUID NOT NULL,
    PRIMARY KEY (character_id, panel_id),
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (panel_id) REFERENCES panels(id) ON DELETE CASCADE
);

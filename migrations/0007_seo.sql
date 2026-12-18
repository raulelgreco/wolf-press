-- SEO de cada matéria e item (JSON: title, description, image, keyword, noindex). Páginas guardam o seu dentro de pages.data.
ALTER TABLE posts ADD COLUMN seo TEXT NOT NULL DEFAULT '{}';
ALTER TABLE items ADD COLUMN seo TEXT NOT NULL DEFAULT '{}';

-- Ideas de regalo sin asignar a nadie: contact_id pasa a admitir nulo
ALTER TABLE "gift_ideas" ALTER COLUMN "contact_id" DROP NOT NULL;

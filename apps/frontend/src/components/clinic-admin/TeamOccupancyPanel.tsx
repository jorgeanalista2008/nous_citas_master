import React from 'react';
import { ProfessionalStatusItem } from './types';

interface TeamOccupancyPanelProps {
  team: ProfessionalStatusItem[];
  onOpenSchedule: () => void;
}

export const TeamOccupancyPanel: React.FC<TeamOccupancyPanelProps> = ({
  team,
  onOpenSchedule,
}) => {
  return (
    <section className="cad-card" aria-label="Equipo y consultorios hoy">
      <div className="cad-card-head">
        <div>
          <h2>Equipo y consultorios hoy</h2>
          <p>Profesionales registrados en el centro</p>
        </div>
        <button type="button" className="cad-link" onClick={onOpenSchedule}>
          Ver agenda →
        </button>
      </div>

      <div className="cad-team-list">
        {team.map((prof) => {
          return (
            <div key={prof.id} className="cad-team-row">
              <div className="cad-team-identity">
                <span className="cad-team-avatar">{prof.initials}</span>
                <div>
                  <div className="cad-team-name-line">
                    <strong>{prof.name}</strong>
                  </div>
                  <span className="cad-team-spec">{prof.specialty}</span>
                </div>
              </div>

            </div>
          );
        })}
      </div>
    </section>
  );
};

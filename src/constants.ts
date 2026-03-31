export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
export const HORAS = ['15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

export const TEMARIOS: Record<string, any> = {
    'Matemáticas': {
        '1º Bachillerato': {
            'Bloque 1: Números y Álgebra': {
                'Tema 1: Números Reales y Complejos': [
                    'Sesión 1: Números Reales. Intervalos, valor absoluto y desigualdades.',
                    'Sesión 2: Radicales I. Operaciones con radicales, simplificación y racionalización.',
                    'Sesión 3: Logaritmos I. Definición, propiedades y cambio de base.',
                    'Sesión 4: Logaritmos II. Ecuaciones logarítmicas y exponenciales.',
                    'Sesión 5: Números Complejos I. Definición, forma binómica y operaciones básicas.',
                    'Sesión 6: Números Complejos II. Forma polar, trigonométrica y cálculo de raíces.'
                ],
                'Tema 2: Álgebra (Ecuaciones y Sistemas)': [
                    'Sesión 7: Polinomios. Repaso de Ruffini, teorema del resto y factorización.',
                    'Sesión 8: Ecuaciones Racionales e Irracionales. Resolución y comprobación de soluciones.',
                    'Sesión 9: Sistemas de Ecuaciones I. Sistemas lineales (Método de Gauss).',
                    'Sesión 10: Sistemas de Ecuaciones II. Sistemas no lineales (sustitución y reducción).',
                    'Sesión 11: Inecuaciones I. Inecuaciones lineales y de segundo grado con una incógnita.',
                    'Sesión 12: Inecuaciones II. Sistemas de inecuaciones con una y dos incógnitas.'
                ]
            },
            'Bloque 2: Trigonometría': {
                'Tema 3: Razones Trigonométricas': [
                    'Sesión 13: Unidades Angulares. Grados y radianes. Razones trigonométricas en el círculo goniométrico.',
                    'Sesión 14: Relaciones Trigonométricas. Identidades fundamentales y reducción al primer cuadrante.',
                    'Sesión 15: Teoremas de Resolución de Triángulos I. Teorema del Seno.',
                    'Sesión 16: Teoremas de Resolución de Triángulos II. Teorema del Coseno y resolución completa.'
                ],
                'Tema 4: Funciones y Ecuaciones Trigonométricas': [
                    'Sesión 17: Fórmulas Trigonométricas. Suma, diferencia, ángulo doble y ángulo mitad.',
                    'Sesión 18: Ecuaciones Trigonométricas I. Resolución de ecuaciones básicas (sin x = a).',
                    'Sesión 19: Ecuaciones Trigonométricas II. Resolución de ecuaciones complejas (con identidades).'
                ]
            },
            'Bloque 3: Geometría Analítica': {
                'Tema 5: Vectores en el Plano': [
                    'Sesión 20: Vectores I. Operaciones (suma, producto por escalar) y base.',
                    'Sesión 21: Vectores II. Producto escalar, módulo, ángulo y perpendicularidad.'
                ],
                'Tema 6: La Recta en el Plano': [
                    'Sesión 22: Ecuaciones de la Recta I. Vectorial, paramétrica y continua.',
                    'Sesión 23: Ecuaciones de la Recta II. Explícita, general (implícita) y punto-pendiente.',
                    'Sesión 24: Posiciones Relativas. Intersección de rectas y paralelismo.',
                    'Sesión 25: Distancias y Ángulos. Distancia entre puntos, punto-recta y ángulo entre rectas.'
                ],
                'Tema 7: Cónicas': [
                    'Sesión 26: Circunferencia. Ecuación canónica y general.',
                    'Sesión 27: Elipse e Hipérbola. Definición, elementos y ecuaciones reducidas.',
                    'Sesión 28: Parábola. Elementos y ecuación.'
                ]
            },
            'Bloque 4: Análisis': {
                'Tema 8: Funciones y Límites': [
                    'Sesión 29: Propiedades de las Funciones. Dominio, recorrido, simetría y periodicidad.',
                    'Sesión 30: Funciones Elementales. Lineales, cuadráticas, exponenciales y logarítmicas.',
                    'Sesión 31: Límites I. Concepto de límite y cálculo de límites finitos.',
                    'Sesión 32: Límites II. Límites infinitos y en el infinito. Indeterminaciones (0/0, inf/inf).',
                    'Sesión 33: Continuidad. Tipos de discontinuidad y estudio de funciones a trozos.',
                    'Sesión 34: Asíntotas. Cálculo de asíntotas verticales, horizontales y oblicuas.'
                ],
                'Tema 9: Derivadas': [
                    'Sesión 35: Definición de Derivada. Tasa de variación media e instantánea. Interpretación geométrica.',
                    'Sesión 36: Reglas de Derivación I. Derivadas de funciones elementales (polinómicas, raíces).',
                    'Sesión 37: Reglas de Derivación II. Producto, cociente y Regla de la Cadena.',
                    'Sesión 38: Aplicaciones de la Derivada I. Recta tangente y normal.',
                    'Sesión 39: Aplicaciones de la Derivada II. Monotonía (crecimiento/decrecimiento) y extremos locales.'
                ]
            },
            'Bloque 5: Estadística y Probabilidad': {
                'Tema 10: Probabilidad': [
                    'Sesión 40: Combinatoria. Variaciones, permutaciones y combinaciones.',
                    'Sesión 41: Probabilidad I. Espacio muestral, sucesos y Regla de Laplace.',
                    'Sesión 42: Probabilidad II. Probabilidad condicionada y Teorema de Bayes.'
                ],
                'Tema 11: Distribuciones de Probabilidad': [
                    'Sesión 43: Variable Aleatoria Discreta. Distribución Binomial.',
                    'Sesión 44: Variable Aleatoria Continua. Distribución Normal y tipificación.'
                ]
            }
        },
        '2º Bachillerato / Selectividad': {
            'Bloque 1: Álgebra': {
                'Tema 1: Matrices y determinantes': [
                    'Sesión 1: Matrices I. Definición, tipos y operaciones básicas.',
                    'Sesión 2: Matrices II. Producto de matrices y potencias.',
                    'Sesión 3: Determinantes I. Cálculo de orden 2 y 3 (Sarrus).',
                    'Sesión 4: Determinantes II. Desarrollo por adjuntos y orden superior.',
                    'Sesión 5: Rango de una Matriz. Método de Gauss y determinantes.',
                    'Sesión 6: Matriz Inversa. Adjuntos y Gauss-Jordan.',
                    'Sesión 7: Ecuaciones Matriciales. AX=B, XA=B, AXB=C.'
                ],
                'Tema 2: Sistemas de ecuaciones': [
                    'Sesión 8: Sistemas de Ecuaciones I. Teorema de Rouché-Frobenius.',
                    'Sesión 9: Sistemas de Ecuaciones II. Gauss y Regla de Cramer.',
                    'Sesión 10: Sistemas con Parámetros. Discusión y resolución.',
                    'Sesión 11: Problemas de Álgebra. Aplicaciones a la vida real.'
                ]
            },
            'Bloque 2: Geometría': {
                'Tema 1: Vectores': [
                    'Sesión 12: Vectores en el Espacio. Operaciones y base.',
                    'Sesión 13: Productos Vectoriales. Escalar, vectorial y áreas.',
                    'Sesión 14: Producto Mixto. Volúmenes.'
                ],
                'Tema 2: Ecuaciones de rectas y planos': [
                    'Sesión 15: La Recta en el Espacio. Ecuaciones y determinación.',
                    'Sesión 16: El Plano en el Espacio. Ecuaciones y vector normal.'
                ],
                'Tema 3: Posiciones relativas, ángulos y distancias': [
                    'Sesión 17: Posiciones Relativas I. Recta-recta y recta-plano.',
                    'Sesión 18: Posiciones Relativas II. Entre dos y tres planos.',
                    'Sesión 19: Ángulos en el Espacio. Rectas y planos.',
                    'Sesión 20: Distancias I. Punto-punto y punto-plano/recta.',
                    'Sesión 21: Distancias II. Planos paralelos y rectas que se cruzan.',
                    'Sesión 22: Problemas Métricos. Simétricos y proyecciones.'
                ]
            },
            'Bloque 3: Análisis': {
                'Tema 1: Estudio de funciones y derivadas': [
                    'Sesión 23: Límites y Continuidad. Repaso y estudio en un punto.',
                    'Sesión 24: Teoremas de Continuidad. Bolzano y Valores Intermedios.',
                    'Sesión 25: Derivabilidad. Concepto y estudio en funciones a trozos.',
                    'Sesión 26: Reglas de Derivación. Elementales y cadena.',
                    'Sesión 27: Recta Tangente y Normal. Aplicaciones geométricas.',
                    'Sesión 28: Regla de L\'Hôpital. Indeterminaciones.',
                    'Sesión 29: Teoremas de Derivabilidad. Rolle y Valor Medio.',
                    'Sesión 30: Monotonía y Curvatura. Máximos, mínimos e inflexión.',
                    'Sesión 33: Representación de Funciones. Estudio completo.'
                ],
                'Tema 2: Optimización': [
                    'Sesión 31: Optimización I. Planteamiento de problemas.',
                    'Sesión 32: Optimización II. Problemas complejos.'
                ],
                'Tema 3: Integrales y Áreas': [
                    'Sesión 34: Primitivas e Integrales Inmediatas. Concepto y tablas.',
                    'Sesión 35: Métodos de Integración I. Por partes.',
                    'Sesión 36: Métodos de Integración II. Sustitución.',
                    'Sesión 37: Métodos de Integración III. Racionales.',
                    'Sesión 38: Integral Definida. Regla de Barrow.',
                    'Sesión 39: Cálculo de Áreas I. Función y eje X.',
                    'Sesión 40: Cálculo de Áreas II. Entre funciones.'
                ]
            },
            'Bloque 4: Probabilidad y Estadística': {
                'Tema 1: Probabilidad': [
                    'Sesión 41: Combinatoria y Sucesos. Leyes de Morgan.',
                    'Sesión 42: Probabilidad Condicionada. Árbol y contingencia.',
                    'Sesión 43: Teoremas de Probabilidad. Total y Bayes.',
                    'Sesión 44: Distribución Binomial. Parámetros y cálculo.',
                    'Sesión 45: Distribución Normal I. Tipificación y tabla.',
                    'Sesión 46: Distribución Normal II. Aproximación Binomial.'
                ],
                'Tema 2: Estadística': [
                    'Sesión 47: Inferencia Estadística I. Muestreo y media muestral.',
                    'Sesión 48: Inferencia Estadística II. Intervalos de confianza.'
                ]
            }
        }
    },
    'Física': {
        '1º Bachillerato': {
            'Temario': {
                'Tema 1: Cinemática': [
                    'Sesión 26: Conceptos Básicos. Posición, trayectoria, velocidad y aceleración.',
                    'Sesión 27: Movimientos Rectilíneos. MRU y MRUA.',
                    'Sesión 28: Movimiento Vertical. Caída libre y lanzamiento.',
                    'Sesión 29: Composición de Movimientos I. Parabólico.',
                    'Sesión 30: Composición de Movimientos II. Problemas complejos.',
                    'Sesión 31: Movimiento Circular. MCU y MCUA.',
                    'Sesión 32: Movimiento Armónico Simple (MAS) I. Conceptos.',
                    'Sesión 33: Movimiento Armónico Simple (MAS) II. Muelles y péndulos.'
                ],
                'Tema 2: Dinámica': [
                    'Sesión 34: Leyes de Newton. Primera, segunda y tercera.',
                    'Sesión 35: Fuerzas Comunes. Peso, normal, tensión y elástica.',
                    'Sesión 36: Fuerza de Rozamiento. Estático y dinámico.',
                    'Sesión 37: Aplicaciones de la Dinámica I. Planos inclinados y poleas.',
                    'Sesión 38: Aplicaciones de la Dinámica II. Movimiento circular.',
                    'Sesión 39: Momento Lineal e Impulso. Conservación y choques.'
                ],
                'Tema 3: Gravitación': [
                    'Sesión 40: Ley de Gravitación Universal. Fuerza y campo.',
                    'Sesión 41: Leyes de Kepler. Movimiento planetario.'
                ],
                'Tema 4: Trabajo, Energía y Potencia': [
                    'Sesión 42: Trabajo y Potencia. Definición y cálculo.',
                    'Sesión 43: Energía Mecánica. Cinética y potencial.',
                    'Sesión 44: Conservación de la Energía. Sistemas no conservativos.'
                ],
                'Tema 5: Electricidad': [
                    'Sesión 45: Carga Eléctrica y Ley de Coulomb.',
                    'Sesión 46: Campo Eléctrico y Potencial Eléctrico.',
                    'Sesión 47: Corriente Eléctrica y Ley de Ohm.',
                    'Sesión 48: Ley de Joule y Potencia Eléctrica.',
                    'Sesión 49: Fuerza Electromotriz (FEM). Generadores.'
                ]
            }
        },
        '2º Bachillerato / Selectividad': {
            'Bloque 0: Repaso de vectores': {
                'Bloque 0: Repaso de vectores': [
                    'Sesión 1: Vectores I. Magnitudes, componentes y unidad.',
                    'Sesión 2: Vectores II. Producto escalar y vectorial.',
                    'Sesión 3: Cálculo para Física. Derivadas e integrales básicas.'
                ]
            },
            'Bloque 1: Campos gravitatorio, eléctrico y magnético': {
                'Tema 1: Campo gravitatorio': [
                    'Sesión 4: Leyes de Kepler. Momento angular.',
                    'Sesión 5: Ley de Gravitación Universal. Superposición.',
                    'Sesión 6: Campo Gravitatorio. Intensidad y líneas.',
                    'Sesión 7: Energía Potencial Gravitatoria. Trabajo.',
                    'Sesión 8: Dinámica de Satélites I. Velocidad y periodo.',
                    'Sesión 9: Dinámica de Satélites II. Energía y escape.',
                    'Sesión 10: Cosmología y Astrofísica. Evolución del universo.'
                ],
                'Tema 2: Campo eléctrico': [
                    'Sesión 11: Ley de Coulomb. Superposición.',
                    'Sesión 12: Campo Eléctrico. Intensidad en discretas.',
                    'Sesión 13: Flujo Eléctrico y Ley de Gauss.',
                    'Sesión 14: Potencial Eléctrico. Diferencia de potencial.',
                    'Sesión 15: Movimiento de Cargas. Condensadores.'
                ],
                'Tema 3: Campo magnético': [
                    'Sesión 16: Introducción al Magnetismo. Fuentes y líneas.',
                    'Sesión 17: Fuerza de Lorentz. Movimiento en campos.',
                    'Sesión 18: Aplicaciones de Lorentz. Espectrómetro y ciclotrón.',
                    'Sesión 19: Ley de Biot-Savart y Ampère.',
                    'Sesión 20: Fuerza Magnética sobre Conductores.'
                ],
                'Tema 4: Inducción electromagnética': [
                    'Sesión 21: Flujo Magnético y Faraday.',
                    'Sesión 22: Ley de Faraday-Lenz. Sentido de corriente.',
                    'Sesión 23: Autoinducción e Inducción Mutua.',
                    'Sesión 24: Generadores y Motores.',
                    'Sesión 25: Transformadores y Transporte de Energía.'
                ]
            },
            'Bloque 2: Vibraciones y ondas': {
                'Tema 1: Movimiento armónico simple': [
                    'Sesión 26: Cinemática del MHS. Ecuaciones.',
                    'Sesión 27: Dinámica del MHS. Muelle y péndulo.',
                    'Sesión 28: Energía en el MHS.'
                ],
                'Tema 2: Movimiento ondulatorio': [
                    'Sesión 29: Ondas Armónicas. Parámetros.',
                    'Sesión 30: Fenómenos Ondulatorios I. Huygens.',
                    'Sesión 31: Fenómenos Ondulatorios II. Interferencia.',
                    'Sesión 32: Ondas Sonoras. Intensidad y Doppler.'
                ]
            },
            'Bloque 3: Óptica': {
                'Tema único: Óptica geométrica y física': [
                    'Sesión 33: Naturaleza de la Luz. Velocidad.',
                    'Sesión 34: Óptica Física. Dispersión y polarización.',
                    'Sesión 35: Óptica Geométrica I. Snell y espejos.',
                    'Sesión 36: Óptica Geométrica II. Lentes delgadas.',
                    'Sesión 37: Instrumentos Ópticos y el Ojo Humano.'
                ]
            },
            'Bloque 4: Física moderna': {
                'Tema 1: Relatividad': [
                    'Sesión 38: Relatividad Especial I. Postulados.',
                    'Sesión 39: Relatividad Especial II. Masa y energía.'
                ],
                'Tema 2: Física cuántica': [
                    'Sesión 40: Orígenes de la Cuántica. Fotoeléctrico.',
                    'Sesión 41: Dualidad Onda-Corpúsculo. Heisenberg.',
                    'Sesión 42: Modelos Atómicos. Bohr.'
                ],
                'Tema 3: Física nuclear y de partículas': [
                    'Sesión 43: El Núcleo Atómico. Estabilidad.',
                    'Sesión 44: Radiactividad. Vida media.',
                    'Sesión 45: Reacciones Nucleares. Fisión y fusión.',
                    'Sesión 46: Modelo Estándar. Partículas elementales.'
                ]
            }
        }
    },
    'Química': {
        '1º Bachillerato': {
            'Temario': {
                'Tema 1: Estructura Atómica y Tabla Periódica': [
                    'Sesión 1: Modelos Atómicos. Repaso histórico.',
                    'Sesión 2: Configuración Electrónica. Principios.',
                    'Sesión 3: Tabla Periódica I. Estructura y grupos.',
                    'Sesión 4: Tabla Periódica II. Propiedades periódicas.'
                ],
                'Tema 2: Enlace Químico y Formulación': [
                    'Sesión 5: Enlace Iónico. Born-Haber.',
                    'Sesión 6: Enlace Covalente I. Lewis y octeto.',
                    'Sesión 7: Enlace Covalente II. RPECV y polaridad.',
                    'Sesión 8: Fuerzas Intermoleculares. Hidrógeno.',
                    'Sesión 9: Enlace Metálico. Modelos.',
                    'Sesión 10: Formulación Inorgánica I. Óxidos e hidruros.',
                    'Sesión 11: Formulación Inorgánica II. Oxoácidos y sales.'
                ],
                'Tema 3: Estequiometría y Reacciones Químicas': [
                    'Sesión 12: Conceptos Fundamentales. Mol y Avogadro.',
                    'Sesión 13: Gases Ideales. Dalton.',
                    'Sesión 14: Disoluciones. Concentración.',
                    'Sesión 15: Estequiometría I. Masa-masa.',
                    'Sesión 16: Estequiometría II. Reactivo limitante.',
                    'Sesión 17: Estequiometría III. Pureza.'
                ],
                'Tema 4: Termoquímica y Cambios Energéticos': [
                    'Sesión 18: Conceptos Básicos. Sistema y entalpía.',
                    'Sesión 19: Reacciones Exotérmicas y Endotérmicas.',
                    'Sesión 20: Ley de Hess. Cálculo de AH.',
                    'Sesión 21: Entalpías de Formación y de Enlace.'
                ],
                'Tema 5: Química Orgánica': [
                    'Sesión 22: Introducción a la Química Orgánica.',
                    'Sesión 23: Grupos Funcionales I. Alcoholes y cetonas.',
                    'Sesión 24: Grupos Funcionales II. Ácidos y aminas.',
                    'Sesión 25: Isomería. Cadena y geométrica.'
                ]
            }
        },
        '2º Bachillerato / Selectividad': {
            'Temario': {
                'Tema 1: Formulación y Repaso Estequiométrico': [
                    'Sesión 1: Formulación Inorgánica. IUPAC.',
                    'Sesión 2: Oxoácidos y Sales. Ternarios.',
                    'Sesión 3: Formulación Orgánica I. Hidrocarburos.',
                    'Sesión 4: Formulación Orgánica II. Grupos oxigenados.',
                    'Sesión 5: Repaso Estequiométrico. Moles y gases.'
                ],
                'Tema 2: Estructura Atómica y Propiedades Periódicas': [
                    'Sesión 6: Modelos Atómicos y Cuántica. Bohr.',
                    'Sesión 7: Números Cuánticos y Orbitales.',
                    'Sesión 8: Configuraciones Electrónicas. Aufbau.',
                    'Sesión 9: Tabla Periódica. Relación con configuración.',
                    'Sesión 10: Propiedades Periódicas I. Radio.',
                    'Sesión 11: Propiedades Periódicas II. Ionización.'
                ],
                'Tema 3: Enlace Químico': [
                    'Sesión 12: Enlace Iónico. Ciclo de Born-Haber.',
                    'Sesión 13: Enlace Covalente I. Lewis y excepciones.',
                    'Sesión 14: Enlace Covalente II. RPECV.',
                    'Sesión 15: Teoría del Enlace de Valencia (TEV).',
                    'Sesión 16: Fuerzas Intermoleculares. Van der Waals.',
                    'Sesión 17: Enlace Metálico. Nube electrónica.'
                ],
                'Tema 4: Termodinámica Química': [
                    'Sesión 18: Primer Principio. Energía interna.',
                    'Sesión 19: Entalpía de Reacción. Diagramas.',
                    'Sesión 20: Ley de Hess. Ciclos.',
                    'Sesión 21: Entalpías de Formación y Enlace.',
                    'Sesión 22: Entropía y Energía Libre. Gibbs.'
                ],
                'Tema 5: Cinética Química': [
                    'Sesión 23: Velocidad de Reacción. Orden.',
                    'Sesión 24: Teorías de la Cinética. Colisiones.',
                    'Sesión 25: Factores que afectan la velocidad.'
                ],
                'Tema 6: Equilibrio Químico': [
                    'Sesión 26: La Constante de Equilibrio. Kc y Kp.',
                    'Sesión 27: Grado de Disociación. Gaseosos.',
                    'Sesión 28: Principio de Le Chatelier.',
                    'Sesión 29: Equilibrios Heterogéneos. Solubilidad.',
                    'Sesión 30: Precipitación. Ion común.'
                ],
                'Tema 7: Reacciones Ácido-Base': [
                    'Sesión 31: Teorías Ácido-Base. Brönsted-Lowry.',
                    'Sesión 32: Concepto de pH. Kw.',
                    'Sesión 33: Ácidos y Bases Fuertes/Débiles.',
                    'Sesión 34: Hidrólisis de Sales.',
                    'Sesión 35: Disoluciones Amortiguadoras.',
                    'Sesión 36: Valoraciones Ácido-Base.'
                ],
                'Tema 8: Reacciones de Transferencia de Electrones (Redox)': [
                    'Sesión 37: Conceptos Redox. Oxidación.',
                    'Sesión 38: Ajuste Ion-Electrón I. Ácido.',
                    'Sesión 39: Ajuste Ion-Electrón II. Básico.',
                    'Sesión 40: Celdas Galvánicas. Pilas.',
                    'Sesión 41: Espontaneidad Redox. Gibbs.',
                    'Sesión 42: Electrólisis I. Faraday.',
                    'Sesión 43: Electrólisis II. Aplicaciones.'
                ],
                'Tema 9: Química Orgánica': [
                    'Sesión 44: Isomería. Estructural y estereo.',
                    'Sesión 45: Reacciones Orgánicas I. Sustitución.',
                    'Sesión 46: Reacciones Orgánicas II. Oxidación.',
                    'Sesión 47: Polímeros y Biomoléculas.'
                ]
            }
        }
    },
    'Biología': {
        '1º Bachillerato': {
            'Temario': {
                'Tema 1: Metodología y Proyecto Científico': [
                    'Sesión 1: Método Científico. Etapas e hipótesis.',
                    'Sesión 2: Comunicación Científica. Fuentes.'
                ],
                'Tema 2: Bioquímica: Las Biomoléculas': [
                    'Sesión 3: El Agua y las Sales Minerales.',
                    'Sesión 4: Glúcidos. Clasificación.',
                    'Sesión 5: Lípidos. Clasificación.',
                    'Sesión 6: Proteínas I. Aminoácidos.',
                    'Sesión 7: Proteínas II. Estructuras.',
                    'Sesión 8: Ácidos Nucleicos. Nucleótidos.'
                ],
                'Tema 3: La Célula: Unidad de Vida': [
                    'Sesión 9: Teoría Celular. Endosimbiosis.',
                    'Sesión 10: Tipos Celulares. Procariotas.',
                    'Sesión 11: Células Eucariotas I. Membrana.',
                    'Sesión 12: Células Eucariotas II. Transporte.',
                    'Sesión 13: Orgánulos Celulares I. Núcleo.',
                    'Sesión 14: Orgánulos Celulares II. Golgi.',
                    'Sesión 15: Orgánulos Celulares III. Mitocondrias.',
                    'Sesión 16: Orgánulos Celulares IV. Ribosomas.',
                    'Sesión 17: Pared Celular y Matriz Extracelular.'
                ],
                'Tema 4: Genética y Herencia': [
                    'Sesión 18: Conceptos Básicos de Genética.',
                    'Sesión 19: Leyes de Mendel I. Monohibridismo.',
                    'Sesión 20: Leyes de Mendel II. Intermedia.',
                    'Sesión 21: Genética Humana. Sexo.',
                    'Sesión 22: Mutaciones. Tipos.'
                ],
                'Tema 5: Ecología y Sostenibilidad': [
                    'Sesión 23: El Ecosistema. Componentes.',
                    'Sesión 24: Dinámica de Ecosistemas. Energía.',
                    'Sesión 25: Ciclos Biogeoquímicos. Carbono.',
                    'Sesión 26: Biodiversidad. Importancia.'
                ],
                'Tema 6: Historia de la Vida y Evolución': [
                    'Sesión 27: Origen y Evolución de la Vida.',
                    'Sesión 28: Taxonomía y Clasificación.'
                ],
                'Tema 7: Fisiología e Histología Animal': [
                    'Sesión 29: Organización Animal. Tejidos.',
                    'Sesión 30: Función de Nutrición I. Digestión.',
                    'Sesión 31: Función de Nutrición II. Respiración.',
                    'Sesión 32: Función de Nutrición III. Circulación.',
                    'Sesión 33: Función de Nutrición IV. Excreción.',
                    'Sesión 34: Función de Relación I. Nervioso.',
                    'Sesión 35: Función de Relación II. Endocrino.',
                    'Sesión 36: Función de Relación III. Receptores.',
                    'Sesión 37: Función de Reproducción. Sexual.'
                ],
                'Tema 8: Fisiología e Histología Vegetal': [
                    'Sesión 38: Organización Vegetal. Tejidos.',
                    'Sesión 39: Nutrición Vegetal I. Xilema.',
                    'Sesión 40: Nutrición Vegetal II. Fotosíntesis.',
                    'Sesión 41: Nutrición Vegetal III. Floema.',
                    'Sesión 42: Relación Vegetal. Fitohormonas.',
                    'Sesión 43: Reproducción Vegetal. Ciclos.'
                ],
                'Tema 9: Microorganismos y Formas Acelulares': [
                    'Sesión 44: El Mundo de los Microbios.',
                    'Sesión 45: Formas Acelulares. Virus.',
                    'Sesión 46: Microbiología Aplicada.'
                ]
            }
        },
        '2º Bachillerato / Selectividad': {
            'Temario': {
                'Tema 1: Bioquímica Avanzada': [
                    'Sesión 1: Bioelementos y Agua.',
                    'Sesión 2: Sales Minerales. Ósmosis.',
                    'Sesión 3: Glúcidos I. Isomería.',
                    'Sesión 4: Glúcidos II. O-glucosídico.',
                    'Sesión 5: Lípidos I. Saponificables.',
                    'Sesión 6: Lípidos II. Insaponificables.',
                    'Sesión 7: Proteínas I. Aminoácidos.',
                    'Sesión 8: Proteínas II. Estructura.',
                    'Sesión 9: Proteínas III. Enzimas.',
                    'Sesión 10: Ácidos Nucleicos I. ADN.',
                    'Sesión 11: Ácidos Nucleicos II. ARN.'
                ],
                'Tema 2: La Célula y el Metabolismo': [
                    'Sesión 12: Morfología Celular. Orgánulos.',
                    'Sesión 13: Introducción al Metabolismo. Redox.',
                    'Sesión 14: Catabolismo de Glúcidos I. Glucólisis.',
                    'Sesión 15: Catabolismo de Glúcidos II. Krebs.',
                    'Sesión 16: Catabolismo de Glúcidos III. Fosforilación.',
                    'Sesión 17: Catabolismo de Lípidos. Beta.',
                    'Sesión 18: Anabolismo Autótrofo I. Lumínica.',
                    'Sesión 19: Anabolismo Autótrofo II. Oscura.',
                    'Sesión 20: Factores que influyen en la Fotosíntesis.'
                ],
                'Tema 3: Genética Molecular y Biotecnología': [
                    'Sesión 21: Replicación del ADN.',
                    'Sesión 22: Transcripción. Splicing.',
                    'Sesión 23: El Código Genético. Traducción.',
                    'Sesión 24: Regulación de la Expresión Génica.',
                    'Sesión 25: Genética Mendeliana. Problemas.',
                    'Sesión 26: Mutaciones. Cáncer.',
                    'Sesión 27: Ingeniería Genética. PCR.',
                    'Sesión 28: Aplicaciones de la Biotecnología.'
                ],
                'Tema 4: Microbiología e Inmunología': [
                    'Sesión 29: El Mundo Microbiano.',
                    'Sesión 30: Virus. Ciclos.',
                    'Sesión 31: Microorganismos y Enfermedad.',
                    'Sesión 32: El Sistema Inmunitario I. Inflamación.',
                    'Sesión 33: El Sistema Inmunitario II. Linfocitos.',
                    'Sesión 34: Los Anticuerpos. Antígeno.',
                    'Sesión 35: Tipos de Inmunidad. Vacunas.',
                    'Sesión 36: Disfunciones del Sistema Inmune.',
                    'Sesión 37: Trasplantes y Rechazo.'
                ]
            }
        }
    }
};

export const ASIGNATURAS = Object.keys(TEMARIOS);

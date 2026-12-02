# Guía para configurar Jenkins

El equipo de DevOps implementará dos pipelines. Cada job debe apuntar a una rama y un entorno dedicados.

| Job | Rama | Archivo previsto |
| --- | --- | --- |
| cafe-test | test | Jenkinsfile.test |
| cafe-prod | prod | Jenkinsfile.prod |

## Configuración

1. Prepara dos agentes Linux con Docker Engine y Compose, uno por entorno.
2. Crea una credencial Secret file por entorno con las variables de .env.example. Usa valores propios y genera secretos independientes. Configura el host, el puerto y HTTPS fuera del repositorio.
3. Al implementar los Jenkinsfiles, configura dos jobs Pipeline script from SCM. Filtra por test y prod respectivamente. Configura un webhook push con secreto hacia el endpoint /github-webhook/ del Jenkins del equipo.
4. En cada job verifica la rama, ejecuta las pruebas, construye imágenes con el SHA del commit mediante IMAGE_TAG y prueba el stack de forma aislada. Despliega solo si pasan las validaciones. Usa proyectos Compose y bases de datos separados.
5. Conserva la imagen anterior y un respaldo de PostgreSQL. Comprueba /actuator/health y /api/menu tras el despliegue. Si falla, informa el error y recupera la última versión compatible.

## Promoción

Crea ramas feature/* desde develop. Integra los cambios a develop mediante PR, promueve a test y verifica las pruebas. Promueve a prod de forma explícita después de la validación. Conserva main como referencia estable.
